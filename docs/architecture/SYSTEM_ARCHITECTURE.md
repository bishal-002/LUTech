# LUTech — System Architecture

## 1. Overview

LUTech is a MERN-stack e-commerce marketplace for technology products with three account roles (customer, seller, admin), a moderated product catalog, cart and checkout, COD and wallet payments, an order lifecycle, reviews, disputes, refunds, seller payouts with recovery deductions, and warranty reminders.

## 2. High-level diagram

```text
React 19 SPA (Vite)                Express 5 API                  MongoDB 6+
frontend/                          backend/                       (local or Atlas)
  src/App.jsx  routes  <---------->  server.js 28 routers  <------>  20 Mongoose models
  services/* via axiosClient         controllers -> services        20 collections
  AuthContext (localStorage JWT)     JWT auth middleware            file metadata in docs
  role-guard components              multer memory -> disk storage
                                   public_uploads/ private_uploads/
```

The frontend is a single-page application. It never talks to MongoDB directly; every request goes through the Express API at `VITE_API_URL`.

## 3. Backend layers

| Layer | Location | Responsibility |
|-------|----------|----------------|
| HTTP entry | `backend/server.js` | dotenv, DNS config, CORS from `CLIENT_URL`, JSON body limit 1 MB, 28 router mounts, `/` and `/api/health`, JSON 404 + global error handler, startup after DB connect |
| Routers | `backend/routes/*.js` (28 files) | Mount controller handlers behind auth/permission middleware |
| Controllers | `backend/controllers/*.js` (33 files) | Request validation and response shaping; some business logic (e.g. `walletController` inline bank-account encryption) |
| Services | `backend/services/*.js` (16 files) | Domain logic: encryption, payouts, storage, notifications, KYC, metrics, platform settings |
| Models | `backend/models/*.js` (21 files: 20 registered Mongoose models plus `ProductCompatibility.js`, an embedded schema used inside `Product`) | Mongoose schemas, validation, indexes |
| Middleware | `backend/middleware/*.js` (10 files) | JWT auth, role gates, admin permissions, upload handling, product/compatibility validation, admin login alerts, admin-target email checks |
| Jobs | `backend/jobs/warrantyReminderJob.js` | In-process scheduler for warranty reminders |
| Utils | `backend/utils/sendEmail.js` | Shared Nodemailer helper |
| Scripts | `backend/scripts/{bootstrap,migrations,diagnostics,probes}`, `backend/tests/{unit,integration,e2e}` | One-off operations and tests; see [Scripts and tests](../development/SCRIPTS_AND_TESTS.md) |

All internal imports are relative `require()` paths; there are no path aliases or `NODE_PATH` configuration. Moving any directory requires updating every importer's relative depth.

## 4. Frontend layers

| Layer | Location | Responsibility |
|-------|----------|----------------|
| Entry | `index.html` -> `src/main.jsx` -> `src/App.jsx` | Bootstrap and the full route table with role guards |
| HTTP | `src/api/axiosClient.js` | Shared axios instance; base URL from `VITE_API_URL` |
| Services | `src/services/*.js` (9 files) | Domain API wrappers (auth, user, product, order, review, dispute, wallet, seller, admin) |
| State | `src/context/AuthContext.jsx` | Auth state + `hasPermission` helper |
| Route guards | `ProtectedRoute.jsx`, `AdminRoute.jsx`, inline guards in `App.jsx` | Customer-only, approved-seller, and admin route protection |
| Pages | `src/pages/{public,customer,seller,admin}/` | 50 routed pages |
| Components | `src/components/` + role subfolders | Shared and role-specific UI |

Auth state is persisted in `localStorage` under `token` and `userInfo` (see `App.jsx`).

## 5. Request flow example (checkout)

```text
CustomerWallet/Cart -> checkout POST /api/orders/checkout
  -> authMiddleware.protect (JWT + account status checks)
  -> checkoutController.createCustomerOrder
       -> Cart/Product/Wallet/WalletTransaction models
       -> walletMoneyService (BDT/poisha rounding)
       -> payoutService (commission snapshots from PlatformSettings/User.commissionRate)
  -> Order document persisted with paymentMethod COD|WALLET
```

## 6. Cross-cutting concerns

1. **Authentication**: JWT Bearer tokens; see [Authentication and authorization](AUTHENTICATION_AND_AUTHORIZATION.md).
2. **Uploads**: multer memory storage, then disk write by the storage services; see [Upload and file-storage architecture](UPLOAD_AND_FILE_STORAGE.md).
3. **Email**: Nodemailer via `utils/sendEmail.js` plus duplicates in `adminSecurityService.js` and `userController.js`.
4. **Audit**: append-only `AuditLog` documents written by `services/auditLogService.js` across admin, seller, and customer actions.
5. **Platform settings**: single `PlatformSettings` document (commission rate, COD caps, payout hold days, master brands).