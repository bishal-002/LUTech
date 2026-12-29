# LUTech — Diagnostics and Probes

Read-only diagnostic scripts under `backend/scripts/diagnostics/` and `backend/scripts/probes/`.

| Script | Purpose |
|--------|---------|
| `mongoCheck.js` | Read-only MongoDB connection/capability probe |
| `driverProbe.js` | MongoDB driver probe |
| `syntaxCheck.js` | Module resolution check for key controllers, models, and scripts |
| `returnShape.js` | Read-only shape inspector |
| `testConnection.js` | Standalone DB probe (needs `mongodb` transitive dep) |

All are read-only and safe to run locally against a test database. `testConnection.js` requires `mongodb` which is present only as a transitive Mongoose dependency; declare it as a direct dependency if the script must keep working after `node_modules` is untracked.

`syntaxCheck.js` hard-codes paths (`controllers/checkoutController.js`, `models/WalletTransaction.js`, `scripts/createWalletPurchaseIndex.js`) resolved against `path.join(__dirname, "..")`. Moving any referenced file without updating `syntaxCheck.js` breaks it.