# LUTech — Diagnostics and Probes

Two distinct folders exist under `backend/scripts/`. Diagnostics are **read-only**. Probes are **write-capable** and modify MongoDB documents.

## 1. Directory layout (verified)

```text
backend/scripts/diagnostics/
  mongoCheck.js
  syntaxCheck.js
  testConnection.js
backend/scripts/probes/
  driverProbe.js
  returnShape.js
```

## 2. Diagnostics (`backend/scripts/diagnostics/`) — read-only

| Script | Purpose | Database effect |
|--------|---------|-----------------|
| `mongoCheck.js` | Connects and runs the `hello` admin command, lists the `wallettransactions` collection metadata/indexes, and aggregates duplicate purchase `referenceId` counts | Read-only (`command`, `listCollections`, `indexes`, `aggregate`) |
| `syntaxCheck.js` | Resolves and loads three modules and checks `checkoutController.createCustomerOrder` is a function | No database connection |
| `testConnection.js` | Opens a `MongoClient` connection and closes it | Read-only (connect only) |

`testConnection.js` requires `mongodb`, which is present only as a transitive Mongoose dependency; declare it as a direct dependency if the script must keep working after `node_modules` is untracked.

`syntaxCheck.js` hard-codes paths (`controllers/checkoutController.js`, `models/WalletTransaction.js`, `scripts/migrations/createWalletPurchaseIndex.js`) resolved against `path.join(__dirname, "..", "..")`. Moving any referenced file without updating `syntaxCheck.js` breaks it.

## 3. Probes (`backend/scripts/probes/`) — write-capable

| Script | Purpose | Database effect |
|--------|---------|-----------------|
| `driverProbe.js` | Checks how `findOneAndUpdate` returns documents with and without `includeResultMetadata` | **Writes** to `wallettransactions`: picks an existing document or inserts a temporary `{ type: "probe" }` document, runs `findOneAndUpdate` with `$set: { probe: 1 }` then `$set: { probe: 2 }`, then deletes the temporary document (if created) or `$unset`s the `probe` field on the existing document. Net document content is restored only if the cleanup runs to completion |
| `returnShape.js` | Verifies Mongoose `findOneAndUpdate` return shape and conditional-debit behavior (`balance: { $gte: amount }`) | **Writes** to `wallets`: inserts a temporary wallet document (`balance: 10000`), applies two `findOneAndUpdate` operations with `$inc` (`-3000`, and `-100000` expected to match nothing), then deletes the temporary wallet |

Both probes change database state while running. Never run them against production. Run them only against a dedicated test database, and confirm the cleanup steps complete (no leftover `probe` field on existing `wallettransactions`, no leftover temporary `wallets` document).

Both connect via `config/db.js` using `MONGO_URI` and hard-code DNS to `8.8.8.8` / `8.8.4.4`. `driverProbe.js` also reads `require("mongodb/package.json")` for the driver version string.