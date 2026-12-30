# LUTech — Migration Instructions

Migration scripts live in `backend/scripts/migrations/`. None are wired to `npm` scripts; run them manually with `node`.

**All seven migrations are database-modifying.** Creating an index changes database state (index metadata and build work) even when it does not alter existing document contents. No migration in this folder is read-only.

## 1. Index creation migrations

These modify index metadata. They do not change document contents, but they **do** write to the database: each `createIndexes()`/`createIndex()` call creates index infrastructure, and building a unique partial index scans the collection and fails if existing data violates the constraint.

| Script | What it does | Effects | Re-run behavior |
|--------|--------------|---------|-----------------|
| `createDisputeRefundIndexes.js` | Calls `createIndexes()` on Dispute, Refund, SellerRecovery, Payout, WalletTransaction | Creates any missing indexes declared in those schemas | Safe to re-run: existing indexes are left in place |
| `createReviewIndexes.js` | Calls `createIndexes()` on Review, Product, User, Order | Creates missing indexes (review, seller-metrics, and related indexes declared in those schemas) | Safe to re-run |
| `createWalletPurchaseIndex.js` | Creates the unique partial index `unique_wallet_purchase_transaction` on `wallettransactions`, after aggregating for duplicate purchase `referenceId`s | Creates index metadata; aborts without changes if duplicates exist | Idempotent: exits early when the index already exists |
| `createWalletRefundIndex.js` | Creates the unique partial index `unique_wallet_refund_credit` on `wallettransactions`, after checking duplicates and conflicting/equivalently-defined indexes | Creates index metadata; aborts without changes on duplicates or mismatched/conflicting indexes | Idempotent: exits early when the index already exists with the expected definition |

## 2. Data migrations

These modify existing documents.

| Script | What it does | Effects | Re-run behavior |
|--------|--------------|---------|-----------------|
| `migrateAdminFullName.js` | Backfills `fullName` from `name` for `User` documents with `role: "admin"` where `fullName` is missing/null/empty | Updates `users` documents; verifies no admin remains without `fullName` | Re-run after success matches nothing; safe to re-run |
| `migrateAdminIntegrations.js` | Normalizes the `PlatformSettings` commission field (`commissionRate` to `defaultCommissionRate`, or initializes it to 5) and backfills `AdminProfile.security.passwordChangedAt` where missing/null | Updates `platformsettings` and `adminprofiles` documents; throws if both commission fields exist with different values | Partly repeatable: commission and timestamp fixes are conditional. Resolve conflicting commission values manually before re-running |
| `migratePayoutDetails.js` | Encrypts plaintext `payout.accountNumber` and `payout.mfsNumber` on `User` documents with `PAYOUT_ENCRYPTION_KEY` | Updates `users` documents; requires `PAYOUT_ENCRYPTION_KEY` to be valid before connecting | Re-run skips already-encrypted values (`enc:v1:` prefix). Changing the key makes values undecryptable; see [SECURITY_AND_GIT_HYGIENE.md](../maintenance/SECURITY_AND_GIT_HYGIENE.md#10-encryption-key-rotation-considerations) |

## 3. Safe execution conditions

- Never run any migration against production without a verified backup and explicit operational approval.
- Run against a staging copy first to confirm behavior.
- Scripts load `dotenv` from `backend/.env` and connect MongoDB via `config/db.js`. DNS configuration differs by script: `migrateAdminFullName.js` sets `1.1.1.1`/`8.8.8.8`; five scripts (`createDisputeRefundIndexes.js`, `createReviewIndexes.js`, `createWalletPurchaseIndex.js`, `createWalletRefundIndex.js`, `migratePayoutDetails.js`) set `8.8.8.8`/`8.8.4.4`; `migrateAdminIntegrations.js` sets no explicit DNS resolvers.
- Exceptions are caught and reported with `process.exitCode = 1`; the scripts disconnect in `finally`.

## 4. Execution example

```bash
cd backend
node scripts/migrations/createDisputeRefundIndexes.js
```

If an index migration fails (for example on existing duplicates), resolve the data conflict first; the unique-index scripts refuse to proceed and list offending `referenceId`s when possible.