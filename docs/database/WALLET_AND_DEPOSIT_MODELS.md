# LUTech — Wallet, Deposit and Transaction Models

## Wallet (`wallets`)

| Field | Type | Required | Default | Index/Unique | Notes |
|-------|------|----------|---------|--------------|-------|
| `customerId` | ObjectId → User | Yes | — | unique, index | |
| `balance` | Number | No | 0 | min: 0 | BDT |
| `bankAccounts[]` | embedded | No | `[]` | — | |

Embedded bank account fields: bankName, accountHolderName (required), accountNumberEncrypted, accountNumberIv, accountNumberTag (all required, select: false), branchName, routingNumber (≤30), lastFour (required, ≤4), isDefault. Account number encrypted with `WALLET_ENCRYPTION_KEY`.

## WalletDeposit (`walletdeposits`)

| Field | Type | Required | Default | Index/Unique | Notes |
|-------|------|----------|---------|--------------|-------|
| `customerId` | ObjectId → User | Yes | — | index | |
| `walletId` | ObjectId → Wallet | Yes | — | | |
| `bankAccountId` | ObjectId | Yes | — | | |
| `bankAccountSnapshot` | embedded | Yes | — | | |
| `amount` | Number | Yes | — | min: 1 | |
| `senderBankName` | String | Yes | — | ≤100 | |
| `transactionReference` | String | Yes | — | unique | uppercase, ≤100 |
| `receiptReference` | String | No | `""` | — | ≤500 |
| `receiptStorageKey` | String | No | `""` | select: false | ≤200 |
| `receiptMimeType` | String | No | `""` | — | enum: pdf/jpeg/png/webp |
| `receiptSizeBytes` | Number | No | 0 | min: 0 | |
| `receiptUploadedAt` | Date | No | `null` | — | |
| `status` | String | No | `"pending"` | index | enum: pending, approved, rejected |
| `adminNote` | String | No | `""` | — | ≤500 |
| `reviewedBy` | ObjectId → User | No | `null` | — | |
| `reviewedAt` | Date | No | `null` | — | |

## WalletTransaction (`wallettransactions`)

| Field | Type | Required | Default | Index/Unique | Notes |
|-------|------|----------|---------|--------------|-------|
| `walletId` | ObjectId → Wallet | Yes | — | index | |
| `customerId` | ObjectId → User | Yes | — | index | |
| `type` | String | Yes | — | | enum: deposit, purchase, refund, withdrawal, adjustment |
| `direction` | String | Yes | — | | enum: credit, debit |
| `amount` | Number | Yes | — | min: 0.01 | BDT |
| `balanceBefore`, `balanceAfter` | Number | Yes | — | min: 0 | |
| `referenceId` | ObjectId | No | `null` | partial unique | |
| `description` | String | No | `""` | — | ≤250 |
| `performedBy` | ObjectId → User | No | `null` | — | |

Partial unique indexes on `referenceId`: one deposit credit, one purchase debit, one refund credit (direction credit) per reference ID.

## Relationships

- One `Wallet` per `customerId` (unique index).
- `WalletDeposit.customerId` → `User`; `walletId` → `Wallet`; `bankAccountId` references a saved bank account.
- `WalletTransaction.walletId` → `Wallet`; `customerId` → `User`; `referenceId` links to Order or Deposit document.
- Refund credits link `WalletTransaction.referenceId` → `Refund._id`.