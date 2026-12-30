# LUTech — Scripts and Tests

Verified paths and purposes. Do not run migrations or write-capable probes against production without a verified backup and explicit operational approval.

## 1. Directory layout

```
backend/scripts/bootstrap/        bootstrapSuperAdmin.js, createAdmin.js
backend/scripts/migrations/       createDisputeRefundIndexes.js, createReviewIndexes.js,
                                  createWalletPurchaseIndex.js, createWalletRefundIndex.js,
                                  migrateAdminFullName.js, migrateAdminIntegrations.js,
                                  migratePayoutDetails.js
backend/scripts/diagnostics/      mongoCheck.js, syntaxCheck.js, testConnection.js
backend/scripts/probes/           driverProbe.js, returnShape.js
backend/tests/unit/               checkout.test.js
backend/tests/integration/        checkoutController.integration.test.js
backend/tests/e2e/                controller.e2e.test.js
```

There is no `npm test` script in `backend/package.json`; tests are run manually with `node`. `frontend/package.json` has no test script.

## 2. `backend/scripts/bootstrap/`

| Script | Purpose | Safe execution conditions |
|--------|---------|---------------------------|
| `createAdmin.js` | Creates an admin account | Run from `backend/` so dotenv resolves `.env`. Non-destructive except creating one user |
| `bootstrapSuperAdmin.js` | Bootstraps the first Super Admin from an existing verified admin user | Only runs when zero `AdminProfile` documents exist. Takes the target email as argv. Requires `ADMIN_ALLOWED_EMAIL_DOMAINS` match |

## 3. `backend/scripts/migrations/`

| Script | Purpose | Safe execution conditions |
|--------|---------|---------------------------|
| `createDisputeRefundIndexes.js` | Creates workflow indexes on Dispute, Refund, SellerRecovery, Payout, WalletTransaction | Database-modifying: index creation changes database state (new/updated index metadata) even though it does not alter document contents. Production use requires verified backup + approval |
| `createReviewIndexes.js` | Creates indexes on Review, Product, User, Order | Database-modifying: index creation. Same requirement |
| `createWalletPurchaseIndex.js` | Creates the unique partial wallet purchase index on `wallettransactions`, after checking for existing duplicates | Database-modifying: index creation. Same requirement |
| `createWalletRefundIndex.js` | Creates the unique partial wallet refund index on `wallettransactions`, after checking for existing duplicates | Database-modifying: index creation. Same requirement |
| `migrateAdminFullName.js` | Data migration for admin full names | Writes to `users` — production use requires verified backup + approval |
| `migrateAdminIntegrations.js` | Data migration for admin integrations | Writes data — production use requires verified backup + approval |
| `migratePayoutDetails.js` | Data migration for payout details | Writes data — production use requires verified backup + approval |

## 4. `backend/scripts/diagnostics/`

| Script | Purpose | Safe execution conditions |
|--------|---------|---------------------------|
| `mongoCheck.js` | Read-only connection/capability probe | Read-only (connect, list collections/indexes, aggregate) |
| `syntaxCheck.js` | Module resolution check for key controllers/models/scripts | Read-only (no database connection) |
| `testConnection.js` | Standalone DB probe (needs `mongodb` transitive dep) | Read-only (connect + close) |

## 5. `backend/scripts/probes/`

| Script | Purpose | Safe execution conditions |
|--------|---------|---------------------------|
| `driverProbe.js` | MongoDB driver probe checking `findOneAndUpdate` return shapes | **Write-capable**: may insert a temporary document in `wallettransactions`, apply `$set` updates, then delete it (or `$unset` the probe field on an existing document) |
| `returnShape.js` | Verifies Mongoose `findOneAndUpdate` return shape and conditional-debit logic | **Write-capable**: inserts a temporary wallet document, applies `$inc` updates, then deletes it |

Diagnostics are **read-only**. Probes are **write-capable** and modify database documents while running. Never run the probes against production; run them only against a dedicated test database and confirm cleanup completes.

## 6. `backend/tests/` (manual execution)

| Test | Type | Purpose | Safe execution conditions |
|------|------|---------|---------------------------|
| `tests/unit/checkout.test.js` | Simulated DB-level | Atomic wallet debits, concurrency overspend protection, ledger continuity, duplicate purchase rejection | Requires `PHASE4_TEST_DB_NAME` set to a dedicated test database; refuses to run against non-test databases |
| `tests/integration/checkoutController.integration.test.js` | Integration | Checkout controller integration | No test runner configured; run manually |
| `tests/e2e/controller.e2e.test.js` | End-to-end | Controller E2E flows | No test runner configured; run manually |

### Running a test manually

```bash
cd backend
PHASE4_TEST_DB_NAME=lutest_tests node tests/unit/checkout.test.js
```

Do not set `PHASE4_TEST_DB_NAME` to your production database name; the script aborts unless the connected DB name looks like a test database and matches the env variable exactly.

## 7. Write-capable items

The following are **write-capable**: `createAdmin.js`, `bootstrapSuperAdmin.js`, all seven migrations (four index-creation migrations modify index metadata; three data migrations modify documents), the two probes (`driverProbe.js`, `returnShape.js`), and any test that creates documents (`checkout.test.js`). Never run them against production without:

1. A verified backup of the affected collections.
2. A tested execution against a staging copy.
3. Explicit operational approval.

## 8. Safe contribution workflow

1. Clone and install backend and frontend dependencies separately (see `docs/setup/FRESH_INSTALLATION.md`).
2. Create `.env` files from `.env.example` templates; never commit real values.
3. Make changes, run `npm run dev` locally, verify the affected flows.
4. Lint the frontend with `npm run lint` in `frontend/`.
5. Open a pull request; the repository owner reviews, commits, and pushes. Do not push directly to shared branches.

## 9. Branch and Git hygiene

- Do not create or switch branches without the repository owner's coordination.
- Do not commit secrets (`.env`, credentials, keys).
- Do not force-push or rewrite shared history.
- Stage only documentation changes unless authorized for code changes.
- The root `.gitignore` has active rules for `node_modules/`, `.env`/`.env.*` (with `!.env.example`), build output, logs, `backend/private_uploads/`, and editor/OS artifacts. Note: `backend/public_uploads/` is intentionally not ignored, and ignore rules do not untrack files that are already tracked. Check `git status` before staging.