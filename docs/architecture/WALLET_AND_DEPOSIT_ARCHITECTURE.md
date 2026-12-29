# LUTech — Wallet and Deposit Architecture

Verified from `controllers/walletController.js`, `controllers/walletReceiptController.js`, `controllers/checkoutController.js`, `services/walletMoneyService.js`, and the wallet models.

## 1. Data model

| Model | Role |
|-------|------|
| `Wallet` | One per customer (`customerId` unique). Holds `balance` (BDT, min 0) and embedded `bankAccounts[]` |
| `WalletDeposit` | Customer deposit request: amount, source bank account snapshot, unique `transactionReference`, receipt metadata, `pending`/`approved`/`rejected` status |
| `WalletTransaction` | Append-only ledger: `type` (`deposit`, `purchase`, `refund`, `withdrawal`, `adjustment`), `direction` (`credit`/`debit`), `amount`, `balanceBefore`/`balanceAfter`, `referenceId` |

Partial unique indexes on `WalletTransaction.referenceId` guarantee at most one deposit credit, one purchase debit, and one refund credit per reference ID (database-level idempotency).

## 2. Money handling

`services/walletMoneyService.js` converts between BDT decimals and integer poisha (`parseMoneyToPoisha`, `poishaToMoney`). Internals compute in poisha; persisted amounts are BDT.

## 3. Customer flow

1. `GET /api/wallet` returns the customer's wallet (balance + masked bank accounts).
2. `POST /api/wallet/bank-accounts` saves a bank account. The account number is encrypted with AES-256-GCM using `WALLET_ENCRYPTION_KEY` (inline in `walletController.js`); only the ciphertext, IV, auth tag, and last four digits are stored.
3. `POST /api/wallet/deposits` creates a `pending` `WalletDeposit` against a saved bank account with a unique transaction reference.
4. `POST /api/wallet/deposits/:id/receipt` attaches a receipt file (multer + `walletReceiptStorageService`).
5. `GET /api/wallet/deposits` and `GET /api/wallet/transactions` list history.

All wallet routes require an authenticated **customer** account (inline `customerOnly` in `walletRoutes.js`).

## 4. Admin approval flow

1. `GET /api/admin/wallet/deposits` lists deposits (permission `manage_wallet_deposits`).
2. `PATCH /api/admin/wallet/deposits/:id/approve` credits the wallet, records a `deposit` credit `WalletTransaction`, and guards duplicates via the partial unique index.
3. `PATCH /api/admin/wallet/deposits/:id/reject` marks the deposit rejected with an admin note.
4. `GET /api/admin/wallet/deposits/:id/receipt` streams the receipt file to wallet admins.

`manage_wallet_deposits` is one of the 2FA-required permissions.

## 5. Checkout integration

Orders support `paymentMethod` `COD` or `WALLET` (`Order.js`). At `POST /api/orders/checkout` with `WALLET`:

1. The controller checks the wallet exists and the balance covers the cart total.
2. Debit runs inside a MongoDB transaction (`session.withTransaction`) with a conditional `findOneAndUpdate` (`balance: { $gte: total }`), so concurrent checkouts cannot overspend.
3. A `purchase` debit `WalletTransaction` records `balanceBefore`/`balanceAfter`.
4. COD orders skip the wallet entirely and are subject to `PlatformSettings.codMaxOrderAmount` and the customer's `maxRefusedCodAllowed` refusal limit.

## 6. Refund integration

Approved refunds with `paymentMethod: "wallet"` credit the customer's wallet and record a `refund` credit transaction linked to the `Refund` document (`Refund.walletTransactionId`); the partial unique index prevents double credits.