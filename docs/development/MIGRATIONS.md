# LUTech — Migration Instructions

Migration scripts live in `backend/scripts/migrations/`. None are wired to `npm` scripts; run them manually with `node`.

## 1. List

| Script | What it does | Write-capable |
|--------|--------------|---------------|
| `createDisputeRefundIndexes.js` | Creates indexes on Dispute, Refund, SellerRecovery, Payout, WalletTransaction | No (index creation only) |
| `createReviewIndexes.js` | Creates indexes on Review | No |
| `createWalletPurchaseIndex.js` | Creates wallet purchase index | No |
| `createWalletRefundIndex.js` | Creates wallet refund index | No |
| `migrateAdminFullName.js` | Data migration for admin full names | Yes |
| `migrateAdminIntegrations.js` | Data migration for admin integrations | Yes |
| `migratePayoutDetails.js` | Data migration for payout details | Yes |

## 2. Safe execution conditions

- Never run write-capable migrations against production without a verified backup and explicit operational approval.
- Run against a staging copy first to confirm behavior.
- Scripts load `dotenv` from `backend/.env` and connect MongoDB via `config/db.js`; they hard-code DNS to `8.8.8.8` / `8.8.4.4`.
- Migrations are idempotent where they only create indexes; data migrations may not be safely re-runnable.

## 3. Execution example

```bash
cd backend
node scripts/migrations/createDisputeRefundIndexes.js
```

If a migration fails halfway, inspect the affected collection before re-running; partial index creation is safe, but data migrations may need manual review.