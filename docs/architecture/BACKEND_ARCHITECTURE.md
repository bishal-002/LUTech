# LUTech — Backend Architecture

Stack: Node.js (CommonJS), Express 5, Mongoose 9, MongoDB, Multer, Nodemailer, bcryptjs, jsonwebtoken, sanitize-html, dotenv, cors. Dev: nodemon.

## 1. Startup sequence (`server.js`)

1. `require("dotenv").config()` loads `backend/.env`.
2. DNS resolvers are forced to `8.8.8.8` / `8.8.4.4` (hard-coded; retained for Atlas SRV resolution).
3. CORS: origins from `CLIENT_URL` (comma-separated, trimmed), `credentials: true`; if unset, all origins.
4. `express.json({ limit: "1mb" })` and `express.urlencoded({ extended: true, limit: "1mb" })`.
5. `GET /` returns `{ message: "LUTech API Running" }`; `GET /api/health` returns status + database state.
6. Routers mount on `/api/...` (see [API documentation](../api/API_REFERENCE.md)).
7. A JSON 404 handler and a global error handler close the middleware chain.
8. `startServer()` connects MongoDB first, then starts the warranty reminder scheduler, then listens on `PORT || 5000`. Startup failure exits the process with code 1.
9. `module.exports = app` (used by tests/tools).

## 2. Route mounting (order-sensitive)

All routers live flat in `backend/routes/` and mount in `server.js`:

| Mount | Router file |
|-------|-------------|
| `/api/users` | `userRoutes.js` |
| `/api/products` | `productRoutes.js` |
| `/api/cart` | `cartRoutes.js` |
| `/api/catalog` | `catalogRoutes.js` |
| `/api/test-email` | `testEmailRoute.js` |
| `/api/reviews` | `reviewRoutes.js` |
| `/api/admin/security`, `/api/admin/profiles`, `/api/admin/platform-settings`, `/api/admin/audit-logs`, `/api/admin/products`, `/api/admin/payouts`, `/api/admin/reviews`, `/api/admin/disputes`, `/api/admin/refunds` | respective `admin*Routes.js` files, mounted before the general admin router |
| `/api/admin` | `adminRoutes.js` |
| `/api/seller/reviews`, `/api/seller/kyc`, `/api/seller/payouts`, `/api/seller/disputes`, `/api/seller/recoveries` | respective seller route files, mounted before the general seller router |
| `/api/seller` | `sellerRoutes.js` |
| `/api/seller/profile` | `sellerProfileRoutes.js` |
| `/api/disputes` | `disputeRoutes.js` |
| `/api/seller/orders` | `orderRoutes.js` |
| `/api/orders` | `customerOrderRoutes.js` |
| `/api/wallet` | `walletRoutes.js` |
| `/api/admin/wallet` | `adminWalletRoutes.js` |

Specific prefixes mount before the general `/api/admin` and `/api/seller` routers; preserve this order in any refactor.

## 3. Controllers and services

Controllers (`backend/controllers/`, 33 files) validate requests, call models/services, and shape responses. `orderController` re-exports `createCustomerOrder` from `checkoutController` for compatibility. Services (`backend/services/`, 16 files) hold domain logic: encryption (`payoutEncryptionService`, inline in `walletController`), payouts (`payoutService`), storage (`productStorageService`, `sellerKycStorageService`, `walletReceiptStorageService`), notifications (`productNotificationService`, `smsService`), KYC (`sellerKycService`), metrics (`sellerMetricsService`), settings (`platformSettingsService`, `adminPolicyService`), admin security (`adminSecurityService`), audit (`auditLogService`), money math (`walletMoneyService`), warranty (`warrantyService`), product validation (`productValidationService`).

## 4. Background job

`jobs/warrantyReminderJob.js` runs an in-process scheduler (started from `server.js`). It processes pending `WarrantyReminder` documents and sends emails via `utils/sendEmail.js`, importing `models/User`.

## 5. Error handling pattern

1. Controllers return explicit `res.status(...).json({ message })` responses.
2. Some services/middleware attach `error.statusCode`; the global handler otherwise returns 500 `{ message: "Internal server error." }`.
3. Unknown paths return 404 `{ message: "API endpoint not found." }`.
4. Mongoose validation errors surface as 400 with messages from the schemas.