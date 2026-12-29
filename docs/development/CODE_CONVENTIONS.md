# LUTech — Coding Conventions

Derived from existing source files.

1. Backend: CommonJS (`require`/`module.exports`); `"type": "commonjs"` in `backend/package.json`. Frontend: ESM (`import`/`export`); `"type": "module"` in `frontend/package.json`.
2. All internal backend paths are relative `require()` calls with no aliases or `NODE_PATH`. Moving files requires updating every importer's relative depth.
3. Mongoose models export `mongoose.models.X || mongoose.model("X", schema)` to avoid re-registration on hot reload.
4. Controllers return explicit `res.status(...).json({ message, ... })` responses; unexpected errors are caught and logged with `console.error`.
5. Money is handled as integer poisha internally (`walletMoneyService.js`) but stored as BDT decimals in MongoDB.
6. Uploads use multer memory storage, then disk write with `wx` flag and random UUID names; never write user-controlled filenames.
7. Audit logs are immutable (`pre("save")` throws on modification; hooks block update/delete operations).
8. Backend env overrides storage roots via `PRODUCT_PUBLIC_STORAGE_DIR`, `PRODUCT_PRIVATE_STORAGE_DIR`, `KYC_PRIVATE_STORAGE_DIR`, `WALLET_RECEIPT_STORAGE_DIR`; defaults resolve from `__dirname`.
9. Frontend env prefix `VITE_` is required for client exposure; only `VITE_API_URL` is used.