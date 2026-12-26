# LUTech — Repository Audit (Phase 1)

Audit date: 2026-12-26
Scope: tracked files, on-disk directories, import/require graph, route registrations, storage paths, `.gitignore` state.
Method: `git ls-files`, `git status --ignored`, directory walk, static reading of entry points and module imports.
This document is descriptive only. No repository files were changed.

---

## 1. Verified inventory

| Metric | Count |
|--------|-------|
| Total tracked files (`git ls-files`) | 3,211 |
| Tracked files inside `node_modules` | 2,941 (all under `backend/node_modules/`) |
| Tracked application / config / docs files | 270 |
| On-disk files in `backend/private_uploads/` | 1 tracked (`product-proofs/...jpg`); `seller-kyc/` folder exists, empty |
| On-disk files in `backend/public_uploads/` | 12 tracked (11 images in `products/images/`, 1 video in `products/videos/`) |
| Ignored paths reported by Git | 3: `frontend/build-verify.log`, `frontend/dist/`, `frontend/node_modules/` |
| Working tree state at audit time | Clean (no untracked files) |

### Tracked files per directory

| Directory | Tracked files |
|-----------|---------------|
| `backend/controllers/` | 33 |
| `backend/routes/` | 28 |
| `backend/models/` | 21 |
| `backend/scripts/` | 17 |
| `backend/services/` | 16 |
| `backend/middleware/` | 10 |
| `backend/config/` | 2 |
| `backend/jobs/` | 1 |
| `backend/utils/` | 1 |
| `frontend/src/pages/public/` | 12 |
| `frontend/src/pages/customer/` | 17 |
| `frontend/src/pages/admin/` | 11 |
| `frontend/src/pages/seller/` | 10 |
| `frontend/src/components/` (root) | 8 |
| `frontend/src/components/{admin,seller,public,customer}/` | 3 / 3 / 2 / 1 |
| `frontend/src/services/` | 9 |
| `frontend/src/api/` | 1 |
| `frontend/src/context/` | 1 |
| `frontend/src/assets/` | 9 |
| `frontend/src/routes/` | 0 (empty folder on disk, not tracked) |
| `docs/` | 6 (2 design docs + 4 maintenance audit docs) |

The 270 tracked non-dependency files include 8 repository-root artifacts, `README.md`, `.gitignore`, `backend/.env`, `frontend/.env`, both `package.json` and both `package-lock.json` files, and the 4 audit documents under `docs/maintenance/`.

---

## 2. Current repository structure

```
LUTech/
├── .audit_diff.txt
├── .audit_payout_diff.txt
├── .build_out.txt
├── .gitignore                      (all rules commented out)
├── .tmp_head_deposits.jsx
├── README.md
├── _eslint2.txt
├── _eslint3.txt
├── _eslint4.txt
├── _eslint_out.txt
├── backend/
│   ├── .env                        (tracked)
│   ├── server.js
│   ├── testConnection.js
│   ├── package.json / package-lock.json
│   ├── driver_probe.txt, e2e.txt, index_result.txt,
│   │   mongo_check.txt, syntax.txt, test_results.txt
│   ├── config/        (2 files)
│   ├── controllers/   (33 files)
│   ├── jobs/          (1 file)
│   ├── middleware/    (10 files)
│   ├── models/        (21 files)
│   ├── routes/        (28 files, all 28 mounted in server.js)
│   ├── scripts/       (16 .js files + finalSummary.txt)
│   ├── services/      (16 files)
│   ├── utils/         (1 file)
│   ├── private_uploads/   (product-proofs, seller-kyc)
│   ├── public_uploads/    (products/images, products/videos)
│   └── node_modules/      (2,941 files tracked in Git)
├── docs/
│   ├── LUTech - API Design Document.md
│   ├── LUTech - Database Design Document.md
│   └── maintenance/       (4 audit documents)
└── frontend/
    ├── .env                        (tracked)
    ├── .gitignore
    ├── README.md
    ├── astryx-component-audit.txt
    ├── eslint.config.js
    ├── index.html
    ├── package.json / package-lock.json
    ├── vite.config.js
    ├── public/         (favicon.svg, icons.svg)
    └── src/
        ├── App.jsx, main.jsx, index.css
        ├── api/axiosClient.js
        ├── assets/     (9 image files)
        ├── components/ (8 shared files + admin/ customer/ public/ seller/)
        ├── context/AuthContext.jsx
        ├── pages/      (public/, customer/, seller/, admin/)
        ├── routes/     (empty)
        └── services/   (9 service modules)
```

---

## 3. Backend architecture

Stack: Node.js (CommonJS, `"type": "commonjs"`), Express 5, Mongoose 9, MongoDB Atlas, Multer for uploads, Nodemailer, bcryptjs, jsonwebtoken, sanitize-html, dotenv. Dev: nodemon.

### Entry point

`backend/server.js` is the single startup file (`npm start` -> `node server.js`, `npm run dev` -> `nodemon server.js`). It:

1. loads `dotenv` from `backend/.env`;
2. forces DNS resolvers to 8.8.8.8 / 8.8.4.4;
3. connects MongoDB via `./config/db`;
4. starts the warranty reminder scheduler (`./jobs/warrantyReminderJob`);
5. mounts 28 routers on `/api/...`;
6. defines `/` and `/api/health`;
7. registers a JSON 404 handler and a global error handler;
8. listens on `process.env.PORT || 5000`;
9. exports `app` via `module.exports`.

`backend/package.json` declares `"main": "index.js"`, but no `index.js` exists. This field is unused by the scripts and is a manifest inconsistency, not a runtime bug.

### Route mounting table (from `server.js`)

| Mount | Router file |
|-------|-------------|
| `/api/users` | `routes/userRoutes.js` |
| `/api/products` | `routes/productRoutes.js` |
| `/api/cart` | `routes/cartRoutes.js` |
| `/api/catalog` | `routes/catalogRoutes.js` |
| `/api/test-email` | `routes/testEmailRoute.js` |
| `/api/reviews` | `routes/reviewRoutes.js` |
| `/api/admin/security` | `routes/adminSecurityRoutes.js` |
| `/api/admin/profiles` | `routes/adminProfileRoutes.js` |
| `/api/admin/platform-settings` | `routes/platformSettingsRoutes.js` |
| `/api/admin/audit-logs` | `routes/auditLogRoutes.js` |
| `/api/admin/products` | `routes/productModerationRoutes.js` |
| `/api/admin/payouts` | `routes/adminPayoutRoutes.js` |
| `/api/admin/reviews` | `routes/adminReviewRoutes.js` |
| `/api/admin/disputes` | `routes/adminDisputeRoutes.js` |
| `/api/admin/refunds` | `routes/adminRefundRoutes.js` |
| `/api/admin` | `routes/adminRoutes.js` (mounted last among admin routes) |
| `/api/seller/reviews` | `routes/sellerReviewRoutes.js` |
| `/api/seller/kyc` | `routes/sellerKycRoutes.js` |
| `/api/seller/payouts` | `routes/payoutRoutes.js` |
| `/api/seller/disputes` | `routes/sellerDisputeRoutes.js` |
| `/api/seller/recoveries` | `routes/sellerRecoveryRoutes.js` |
| `/api/seller` | `routes/sellerRoutes.js` |
| `/api/seller/profile` | `routes/sellerProfileRoutes.js` |
| `/api/disputes` | `routes/disputeRoutes.js` |
| `/api/seller/orders` | `routes/orderRoutes.js` |
| `/api/orders` | `routes/customerOrderRoutes.js` |
| `/api/wallet` | `routes/walletRoutes.js` |
| `/api/admin/wallet` | `routes/adminWalletRoutes.js` |

Note: `/api/seller/orders` is mounted from `orderRoutes.js`, and `/api/seller` from `sellerRoutes.js`. The ordering in `server.js` makes the specific seller prefixes resolve before the general `/api/seller` router. Preserve this order in any refactor.

### Internal dependency pattern

All modules use relative `require()` paths with no path aliases or `NODE_PATH` configuration:

- routes -> `../controllers/*`, `../middleware/*`
- controllers -> `../models/*`, `../services/*`, `./checkoutController` (orderController re-exports `createCustomerOrder`)
- services -> `../models/*`, `../utils/sendEmail`, sibling services (`walletReceiptStorageService` -> `./productStorageService`)
- `jobs/warrantyReminderJob` -> `../models/User`, `../utils/sendEmail`
- scripts -> `../config/db`, `../models/*`, `../services/*`, `../controllers/*`

Because every path is relative and depth-sensitive, moving a directory in isolation breaks its importers. Moves must be planned as whole-layer batches.

### Storage path resolution

Storage roots are resolved from `__dirname` with environment overrides:

| Service | Default path (relative to `backend/`) | Env override |
|---------|-----------------------------------------|--------------|
| `services/productStorageService.js` | `public_uploads/products` | `PRODUCT_PUBLIC_STORAGE_DIR` |
| `services/productStorageService.js` | `private_uploads/product-proofs` | `PRODUCT_PRIVATE_STORAGE_DIR` |
| `services/sellerKycStorageService.js` | `private_uploads` | `KYC_PRIVATE_STORAGE_DIR` |
| `services/walletReceiptStorageService.js` | `private_uploads/wallet-deposit-receipts` | `WALLET_RECEIPT_STORAGE_DIR` |

`wallet-deposit-receipts/` does not exist on disk yet; it is created at runtime. `KYC_PRIVATE_STORAGE_DIR` is currently set in `backend/.env`.

### Registered middleware (backend)

`authMiddleware.js` (`protect`, `adminOnly`, `sellerOnly`), `customerOnly.js`, `adminPermissionMiddleware.js`, `adminLoginAlertMiddleware.js`, `validateAdminTargetEmail.js`, `productUploadMiddleware.js`, `sellerKycUploadMiddleware.js`, `walletReceiptUploadMiddleware.js`, `productCompatibilityMiddleware.js`, `productValidationMiddleware.js`.

### Domain coverage in backend

auth/admin 2FA, users, seller applications and KYC, products and moderation, compatibility, catalog (brands, categories, devices), cart, checkout, orders, reviews and moderation, wallet and deposits, payouts, disputes, refunds, seller recoveries, audit logs, platform settings, warranty reminders.

---

## 4. Frontend architecture

Stack: React 19, Vite 8, react-router-dom 7, axios, Tailwind CSS 4 (Vite plugin), Astryx design system (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`). Scripts: `dev`, `build`, `lint`, `preview`.

### Entry points

- `frontend/index.html` -> `src/main.jsx` -> `src/App.jsx`.
- `src/App.jsx` contains the entire route table inline: `BrowserRouter`, role guard components defined in the same file (`getUserInfo`, `getRoleDestination`, `CustomerOnlyRoute`, `ApprovedSellerRoute`, `SellerPendingRoute`), and all page imports.
- `vite.config.js` registers only `react()` and `tailwindcss()` plugins. No path alias, so every import is relative.
- `src/api/axiosClient.js` is the shared axios instance used by `src/services/*` and a few components directly.

### Route grouping (by role)

- Public: `/`, `/products`, `/product/:id`, `/products/:id`, `/categories`, `/brands`, `/categories/:slug`, `/brands/:slug`, `/compatible-products`, `/login`, `/register`, `/verify-otp`, `/admin/login`, `/admin/2fa`, `*`.
- Customer (`ProtectedRoute allowedRoles={["customer"]}`): `/cart`, `/account/*` (profile, addresses, my-gear, orders, notifications, returns-disputes, disputes, wallet), `/checkout`, `/order-confirmation`, `/wishlist`, `/become-seller`, `/profile`.
- Seller: `/seller/pending`, `/seller/verification-status` (customer or seller), and `/seller/*` under `SellerLayout` (home, dashboard, products, products/add, products/edit/:id, orders, store-profile, payouts, disputes, reviews).
- Admin (`AdminRoute`): `/admin/dashboard`, `/admin/users`, `/admin/seller-applications`, `/admin/product-moderation`, `/admin/catalog`, `/admin/disputes`, `/admin/payouts`, `/admin/settings`, `/admin/team`, `/admin/audit-logs`, `/admin/wallet-deposits`.

### Pages

| Folder | Files |
|--------|-------|
| `src/pages/public/` (12) | AdminLogin, AdminTwoFactor, CatalogBrowse, CatalogDirectory, CompatibleProducts, Home, Login, NotFound, ProductDetails, Products, Register, VerifyOTP |
| `src/pages/customer/` (17) | BecomeSeller, Cart, Checkout, CustomerAccountDashboard, CustomerAddressBook, CustomerDisputeCreate, CustomerDisputeDetails, CustomerDisputes, CustomerMyGear, CustomerNotificationPreferences, CustomerOrderDetails, CustomerOrders, CustomerProfileDetails, CustomerWallet, CustomerWishlist, OrderConfirmation, Profile |
| `src/pages/seller/` (10) | SellerDashboard, SellerDisputes, SellerHome, SellerOrders, SellerPayouts, SellerProductForm, SellerProducts, SellerReviews, SellerStoreProfile, SellerVerificationStatus |
| `src/pages/admin/` (11) | AdminAuditLogs, AdminCatalog, AdminDashboard, AdminDisputes, AdminPayouts, AdminProductModeration, AdminSellerApplications, AdminSettings, AdminTeam, AdminUsers, AdminWalletDeposits |

`pages/customer/CustomerProfileDetails.jsx` is not a routed page; it is a large component imported only by `pages/customer/Profile.jsx`, which renders `<CustomerProfileDetails />`.

### Components (17 tracked)

- Shared root (8): `AdminRoute.jsx`, `AuthLayout.jsx`, `Footer.jsx`, `Loader.jsx`, `Navbar.jsx`, `ProductCard.jsx`, `ProtectedRoute.jsx`, `SearchBar.jsx`.
- `components/admin/` (3): `AdminLayout.jsx`, `AdminSidebar.jsx`, `AdminTopbar.jsx`.
- `components/seller/` (3): `SellerLayout.jsx`, `SellerSidebar.jsx`, `SellerTopbar.jsx`.
- `components/public/` (2): `HomeCatalogs.jsx` (used by `pages/public/Home.jsx`), `ProductCompatibilityReviews.jsx` (used by `pages/public/ProductDetails.jsx`).
- `components/customer/` (1): `OrderProductReview.jsx` (used by `pages/customer/CustomerOrderDetails.jsx`).

Verified usage of shared root components: `Navbar`, `Footer`, `Loader`, `ProductCard` are imported by public and customer pages; `AuthLayout` by Login/Register/VerifyOTP; `ProtectedRoute` and `AdminRoute` by `App.jsx`; `AdminLayout` by admin pages; `SellerLayout` by `App.jsx`.

`components/SearchBar.jsx` has no importers in the repository. It is a self-contained component using `@astryxdesign/core`. It is marked for manual review, not deletion.

`src/routes/` is an empty directory on disk and is not tracked by Git. Routing currently lives only in `App.jsx`.

### Services (9)

`adminService.js`, `authService.js`, `disputeService.js`, `orderService.js`, `productService.js`, `reviewService.js`, `sellerService.js`, `userService.js`, `walletService.js`.

Two pages call `axios`/`axiosClient` directly (`Cart.jsx`, `CustomerAccountDashboard.jsx`, `ProductDetails.jsx`, `BecomeSeller.jsx`), so service-layer coverage is not complete.

---

## 5. Configuration files and purposes

| File | Purpose | Status |
|------|---------|--------|
| `.gitignore` (root) | Ignore rules for the whole repo | Every line is commented out; nothing is effectively ignored |
| `frontend/.gitignore` | Standard Vite ignore list (`logs`, `node_modules`, `dist`, editor folders) | Active, scoped to `frontend/` only |
| `backend/.env` | Runtime secrets and config for the API | Tracked in Git, must be untracked |
| `frontend/.env` | `VITE_API_URL` for the SPA | Tracked in Git, must be untracked |
| `backend/package.json` | Backend scripts and dependencies | `main` points to a non-existent `index.js` |
| `backend/package-lock.json` | Locked dependency tree | Tracked |
| `frontend/package.json` | Frontend scripts and dependencies, `"type": "module"` | Fine |
| `frontend/package-lock.json` | Locked dependency tree | Tracked |
| `frontend/vite.config.js` | React + Tailwind Vite plugins | No aliases |
| `frontend/eslint.config.js` | ESLint flat config | Fine |
| `frontend/index.html` | SPA shell | Fine |
| `docs/LUTech - API Design Document.md` | Describes an earlier MVP API (products/users/cart only) | Outdated relative to the implemented API |
| `docs/LUTech - Database Design Document.md` | Describes an earlier 3-collection MVP schema | Outdated relative to the 21 models implemented |

### Environment variable names referenced (names only, no values)

Backend code reads: `MONGO_URI`, `JWT_SECRET`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_TEST_RECIPIENT`, `WALLET_ENCRYPTION_KEY`, `PAYOUT_ENCRYPTION_KEY`, `ADMIN_2FA_ENCRYPTION_KEY` (via admin security configuration), `ADMIN_ALLOWED_EMAIL_DOMAINS`, `CLIENT_URL`, `PUBLIC_API_URL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_MESSAGING_SERVICE_SID`, `PRODUCT_PUBLIC_STORAGE_DIR`, `PRODUCT_PRIVATE_STORAGE_DIR`, `KYC_PRIVATE_STORAGE_DIR`, `WALLET_RECEIPT_STORAGE_DIR`, `PORT`.

Backend scripts also read: `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_PASSWORD_MAX_AGE_DAYS`.

Frontend reads: `VITE_API_URL`.

---

## 6. Organizational problems found

1. **Dependencies committed:** 2,941 files under `backend/node_modules/` are tracked. Clones carry the full dependency tree and install state is not reproducible from the lockfile alone.
2. **Secrets committed:** `backend/.env` and `frontend/.env` are tracked and contain live configuration names listed above.
3. **Root `.gitignore` disabled:** all rules are commented out, so the usual protections (`node_modules`, `.env`, `dist`, `*.log`) do not exist at repository level.
4. **User media committed:** 13 files under `backend/private_uploads/` and `backend/public_uploads/` are tracked, including a product-verification proof image in a private directory.
5. **Diagnostic artifacts in the repository:** 8 root text/jsx files (`.audit_diff.txt`, `.audit_payout_diff.txt`, `.build_out.txt`, `.tmp_head_deposits.jsx`, `_eslint2.txt`, `_eslint3.txt`, `_eslint4.txt`, `_eslint_out.txt`), 6 backend text files (`driver_probe.txt`, `e2e.txt`, `index_result.txt`, `mongo_check.txt`, `syntax.txt`, `test_results.txt`), `backend/scripts/finalSummary.txt`, `frontend/astryx-component-audit.txt`, and `frontend/build-verify.log` (ignored).
6. **Mixed concerns in `backend/scripts/`:** production bootstrap, schema migrations, diagnostics, and executable test scripts share one flat folder. Several scripts contain hard-coded path lists that depend on current layout (`syntaxCheck.js` references `controllers/checkoutController.js`, `models/WalletTransaction.js`, `scripts/createWalletPurchaseIndex.js`).
7. **Tests are not in a test directory:** `checkoutTests.js`, `checkoutControllerIntegrationTests.js`, `controllerE2E.js` live in `backend/scripts/` and are not wired to any `npm test` script (`backend/package.json` has only `start` and `dev`).
8. **Misplaced page helper:** `pages/customer/CustomerProfileDetails.jsx` is a component in a pages folder.
9. **Empty routing folder:** `frontend/src/routes/` exists but contains nothing; routing is inline in `App.jsx` (a 346-line file holding guards and the route table).
10. **Unused component candidate:** `components/SearchBar.jsx` has no importers.
11. **Broken temporary file:** `.tmp_head_deposits.jsx` at root imports `../../services/walletService` and `../../components/admin/AdminLayout`, paths that cannot resolve from the repository root. It appears to be a stale copy of the admin wallet deposits page.
12. **Garbled README:** `README.md` is stored in a non-UTF-8/binary-like encoding and does not render readable text.
13. **Outdated documentation:** the two existing docs describe an MVP schema and API that no longer match the code (21 models, 28 route files).
14. **Platform-specific config in code:** DNS resolvers are hard-coded in `server.js` and in several scripts/migrations.
15. **Duplicate email transport setup:** Nodemailer transport is configured in `utils/sendEmail.js`, `services/adminSecurityService.js`, and `controllers/userController.js`.
16. **Potential duplicate crypto helpers:** payout encryption lives in `services/payoutEncryptionService.js`; wallet bank-account encryption is implemented inline in `controllers/walletController.js` with a separate key variable.

---

## 7. Uncertain items (need manual confirmation)

| Item | Why uncertain |
|------|---------------|
| `backend/routes/testEmailRoute.js` and `/api/test-email` | Mounted and admin-protected, uses `EMAIL_TEST_RECIPIENT`. Functional, but is it intended for production? |
| `frontend/src/components/SearchBar.jsx` | No importers found. Could be planned work or leftover. |
| `frontend/astryx-component-audit.txt` | Text artifact; may be output of the Astryx CLI and regenerable, but no tooling reference was found. |
| `backend/testConnection.js` | Standalone probe; requires `mongodb` package directly (present only as a transitive dependency of mongoose). |
| `backend/private_uploads/seller-kyc/6b02902f18dfecb2d70a0e8c/` | Empty directory on disk, not tracked. Runtime-created or leftover. |
| `frontend/src/routes/` | Empty folder; intended for future route modules or abandoned. |
| Historical Git contents | Whether `.env` secrets and KYC media were introduced in earlier commits cannot be remediated by untracking alone; see `SECURITY_AND_GIT_HYGIENE.md`. |
