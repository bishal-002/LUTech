# LUTech — API Reference

Route inventory generated from the registered Express routers in `backend/server.js` and the actual route definitions in `backend/routes/*.js`. Base URL: `http://<host>:<port>/api` (from `VITE_API_URL` shape `http://<host>:<port>/api`).

Auth column key: **Public** = no token; **Auth** = valid access token via `protect`; **Admin** = admin role + active `AdminProfile`; **Seller** = `sellerOnly` (approved role + approved KYC); **Customer** = customer role; **Perm: x** = `requireAdminPermission("x")`; **2FA** = the permission is in `TWO_FACTOR_REQUIRED_PERMISSIONS` and needs enabled 2FA.

## 1. Root and health (from `server.js`)

| Method | Path | Auth | Response |
|--------|------|------|----------|
| GET | `/` (no `/api` prefix) | Public | `{ message: "LUTech API Running" }` |
| GET | `/api/health` | Public | `{ status: "ok", database: "connected" \| "disconnected" }` |
| any | unknown path | Public | 404 `{ message: "API endpoint not found." }` |

## 2. Users — `/api/users` (`userRoutes.js`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| POST | `/api/users/register` | Public | Creates an unverified account and sends OTP |
| POST | `/api/users/login` | Public | Password login. Admin 2FA users get `202 { requiresTwoFactor: true, challengeToken, method, expiresIn: 300 }` |
| POST | `/api/users/verify-otp` | Public | Verifies registration OTP |
| POST | `/api/users/resend-otp` | Public | Resends OTP (rate-limited) |
| POST | `/api/users/admin-2fa/verify` | Public | `{ challengeToken, code }` -> `200 { token, user }` |
| GET | `/api/users/profile/:id` | Auth | Legacy profile read |
| PUT | `/api/users/profile/:id` | Auth | Legacy profile update |
| DELETE | `/api/users/profile/:id` | Auth | Legacy profile delete |
| GET | `/api/users/customer/profile` | Auth + Customer (controller enforces) | Populates wishlist products |
| PUT | `/api/users/customer/profile` | Auth + Customer | Updates name/phone/avatar/addresses/billing/preferences/ownedDevices |
| POST | `/api/users/customer/wishlist` | Auth + Customer | `{ productId, variantSku? }` |
| DELETE | `/api/users/customer/wishlist/:productId` | Auth + Customer | Removes all matching entries |
| POST | `/api/users/customer/price-alerts` | Auth + Customer | `{ productId, variantSku?, targetPrice, notifyOnRestock? }` |
| DELETE | `/api/users/customer/price-alerts/:productId` | Auth + Customer | Removes alert |
| POST | `/api/users/customer/recently-viewed` | Auth + Customer | `{ productId }` (max 12 stored) |
| POST | `/api/users/seller-application` | Auth | Submit seller application |
| GET | `/api/users/seller-application` | Auth | Read application status |

`protect` is applied with `router.use(protect)` after the five public routes, so every route below those five requires a token.

## 3. Products — `/api/products` (`productRoutes.js`)

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| static | `/api/products/media/*` | Public | `express.static` of `PUBLIC_PRODUCT_MEDIA_ROOT` (dotfiles denied, maxAge 1y, immutable) |
| POST | `/api/products/uploads/image` | Auth + (seller or admin with `Perm: approve_products`) | Multipart field `image`; multer then `uploadProductImage` |
| POST | `/api/products/uploads/video` | Auth + (seller or admin with `Perm: approve_products`) | Multipart field `video` |
| POST | `/api/products/:id/verification-proof` | Auth + (seller or admin with `Perm: approve_products`) | Multipart field `proof`; private storage |
| GET | `/api/products/compatible/:deviceId` | Public | Approved products compatible with device |
| GET | `/api/products/:id/compatibility` | Public | Compatibility data for one product |
| GET | `/api/products` | Public | Paginated (`page`, `limit` default 12 max 100), filters: `search`, `categoryId`, `brandId`, `condition`, `regionVariant`, `sellerId`, `minPrice`, `maxPrice`, `sort`. Approved-only |
| GET | `/api/products/mine` | Auth + Seller | Seller's own products (paginated) |
| GET | `/api/products/:id` | Public | Approved product only |
| POST | `/api/products` | Auth + (seller or admin with `Perm: approve_products`) | `validateProductPayload`, `validateCompatibilityOnCreate`, `createProduct` |
| PUT | `/api/products/:id/compatibility` | Auth + (seller or admin with `Perm: approve_products`) | `validateCompatibilityOnUpdate` |
| PUT | `/api/products/:id` | Auth + (seller or admin with `Perm: approve_products`) | `validateProductPayload` |
| DELETE | `/api/products/:id` | Auth + `approvedSellerOnly` | Admins receive 403 and must use product moderation instead |

`adminOrApprovedSeller(permission)` checks `req.user.role === "admin"` then `requireAdminPermission(permission)`, otherwise `sellerOnly`.

## 4. Cart — `/api/cart` (`cartRoutes.js`)

`router.use(protect)` applies to all.

| Method | Path | Auth |
|--------|------|------|
| GET | `/api/cart` | Auth |
| POST | `/api/cart` | Auth |
| DELETE | `/api/cart` | Auth |
| PATCH | `/api/cart/:id` | Auth |
| DELETE | `/api/cart/:id` | Auth |

## 5. Catalog — `/api/catalog` (`catalogRoutes.js`)

| Method | Path | Auth |
|--------|------|------|
| GET | `/api/catalog/seller/master-brands` | Auth + Seller |
| GET | `/api/catalog/brands`, `/brands/:id` | Public |
| GET | `/api/catalog/categories`, `/categories/:id` | Public |
| GET | `/api/catalog/devices`, `/devices/:id` | Public |
| GET | `/api/catalog/admin/brands` | Auth + Admin + `Perm: manage_brands` |
| GET | `/api/catalog/admin/categories` | Auth + Admin + `Perm: manage_categories` |
| GET/POST | `/api/catalog/admin/devices` | Auth + Admin + `Perm: manage_categories` |
| PUT | `/api/catalog/admin/devices/:id` | Auth + Admin + `Perm: manage_categories` |
| PATCH | `/api/catalog/admin/devices/:id/deactivate` | Auth + Admin + `Perm: manage_categories` |
| POST/PUT/DELETE | `/api/catalog/brands`, `/brands/:id` | Auth + Admin + `Perm: manage_brands` |
| POST/PUT/DELETE | `/api/catalog/categories`, `/categories/:id` | Auth + Admin + `Perm: manage_categories`; `requireSchemaPermissionWhenPresent` adds `Perm: edit_category_schemas` only when the body contains `specificationTemplate`; `validateCategorySpecificationTemplate` runs before the handler |

`router.use("/admin", protect, adminOnly)` guards the `/admin/*` reads; the brand/category write routes each declare `protect, adminOnly` inline.

## 6. Reviews — `/api/reviews` (`reviewRoutes.js`)

| Method | Path | Auth |
|--------|------|------|
| GET | `/api/reviews/product/:productId` | Public (approved reviews) |
| GET | `/api/reviews/my` | Auth + Customer (inline `customerOnly`) |
| POST | `/api/reviews` | Auth + Customer |
| PUT/PATCH | `/api/reviews/:id` | Auth + Customer |

`router.use(protect)` applies after the public route.

## 7. Admin routes

### 7.1 `/api/admin/security` (`adminSecurityRoutes.js`) — `protect, adminOnly`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/2fa/setup` | Start 2FA enrollment |
| POST | `/2fa/enable` | Confirm and enable 2FA |
| POST | `/2fa/disable/request` | Request disable |
| POST | `/2fa/disable` | Confirm disable |
| PATCH | `/password` | Change admin password |

### 7.2 `/api/admin/profiles` (`adminProfileRoutes.js`) — `protect, adminOnly, Perm: manage_admins`

| Method | Path |
|--------|------|
| GET | `/` |
| GET | `/:id` |
| POST | `/` (`validateAdminTargetEmail`) |
| PATCH | `/:id` |
| PATCH | `/:id/status` |
| PATCH | `/:id/security` |

### 7.3 `/api/admin/platform-settings` (`platformSettingsRoutes.js`) — `protect, adminOnly, Perm: manage_platform_settings`, plus `commissionFieldCompatibility` normalization

| Method | Path |
|--------|------|
| GET | `/` |
| PATCH | `/` |

### 7.4 `/api/admin/audit-logs` (`auditLogRoutes.js`) — `protect, adminOnly, Perm: view_audit_logs`

| Method | Path |
|--------|------|
| GET | `/` (paginated: `page`, `limit` default 20) |
| GET | `/:id` |

### 7.5 `/api/admin/products` (`productModerationRoutes.js`) — `protect, adminOnly`

| Method | Path | Permission |
|--------|------|-----------|
| GET | `/` | `approve_products` (paginated) |
| GET | `/:id/verification-proof` | `approve_products` |
| PATCH | `/:id/approve` | `approve_products` |
| PATCH | `/:id/reject` | `approve_products` |
| PATCH | `/:id/verify-genuine` | `verify_genuine_badge` |
| PATCH | `/:id/suspend` | `suspend_products` |

### 7.6 `/api/admin/payouts` (`adminPayoutRoutes.js`) — `protect, adminOnly, Perm: process_payouts` (2FA required)

| Method | Path |
|--------|------|
| GET | `/summary` |
| GET | `/` (paginated: `page`, `limit` default 20) |
| GET | `/:id` |
| PUT | `/:id/process` |

### 7.7 `/api/admin/reviews` (`adminReviewRoutes.js`) — `protect, adminOnly`

| Method | Path | Permission |
|--------|------|-----------|
| GET | `/` | `view_reviews` (paginated: `page`, `limit` default 20) |
| PATCH | `/:id/approve` | `moderate_reviews` |
| PATCH | `/:id/reject` | `moderate_reviews` |

### 7.8 `/api/admin/disputes` (`adminDisputeRoutes.js`) — `protect, adminOnly`

| Method | Path | Permission |
|--------|------|-----------|
| GET | `/` | `manage_disputes` (paginated) |
| GET | `/:id` | `manage_disputes` |
| POST | `/:id/messages` | `manage_disputes` |
| PATCH | `/:id/status` | `manage_disputes` |
| POST | `/:id/resolve` | `resolve_disputes` (2FA required) |

### 7.9 `/api/admin/refunds` (`adminRefundRoutes.js`) — `protect, adminOnly, Perm: issue_refunds` (2FA required)

| Method | Path |
|--------|------|
| GET | `/` (paginated: `page`, `limit` default 20 max 100) |
| GET | `/:id` |
| PATCH | `/:id/complete` |
| PATCH | `/:id/fail` |

### 7.10 `/api/admin` (`adminRoutes.js`) — `protect, adminOnly` (mounted after the specific admin routers)

| Method | Path | Permission |
|--------|------|-----------|
| GET | `/users/stats` | `view_users` |
| GET | `/users` | `view_users` (paginated: `page`, `limit` default 10 max 100) |
| PUT | `/users/:id/role` | `manage_admins` |
| DELETE | `/users/:id` | `ban_users` |
| GET | `/sellers` | `view_seller_applications` |
| GET | `/sellers/kyc/queue` | `view_seller_applications` |
| GET | `/sellers/:id/kyc` | `view_seller_kyc` |
| GET | `/sellers/:id/kyc/documents/:documentType` | `view_seller_kyc` |
| PUT | `/sellers/:id/approve` | `approve_sellers` (2FA required) |
| PUT | `/sellers/:id/reject` | `reject_sellers` |
| PATCH | `/sellers/:id/upgrade-tier` | `assign_seller_tiers` |
| GET | `/orders` | `view_orders` |
| GET | `/orders/:id` | `view_orders` |
| PATCH/PUT | `/orders/:id/status` | `manage_disputes` |

### 7.11 `/api/admin/wallet` (`adminWalletRoutes.js`) — `protect, adminOnly`

| Method | Path | Permission |
|--------|------|-----------|
| GET | `/deposits` | `manage_wallet_deposits` (2FA required) |
| PATCH | `/deposits/:id/approve` | `manage_wallet_deposits` (2FA required) |
| PATCH | `/deposits/:id/reject` | `manage_wallet_deposits` (2FA required) |
| GET | `/deposits/:id/receipt` | `manage_wallet_deposits` (2FA required) |

## 8. Seller routes

### 8.1 `/api/seller/reviews` (`sellerReviewRoutes.js`) — `protect, sellerOnly`

| Method | Path |
|--------|------|
| GET | `/` (paginated) |

### 8.2 `/api/seller/kyc` (`sellerKycRoutes.js`) — `protect` only (pending applicants need access)

| Method | Path | Notes |
|--------|------|-------|
| GET | `/` | Read own KYC |
| PUT | `/draft` | Save KYC draft |
| POST | `/documents` | Multipart field `document` via `uploadSellerKycDocument` |
| DELETE | `/documents/:documentType` | Delete one document |
| GET | `/documents/:documentType` | Download own document |
| POST | `/phone/send-otp` | Send owner-phone OTP |
| POST | `/phone/verify-otp` | Verify owner-phone OTP |
| POST | `/submit` | Submit KYC for review |

### 8.3 `/api/seller/payouts` (`payoutRoutes.js`) — `protect, sellerOnly`

| Method | Path |
|--------|------|
| GET | `/summary` |
| GET | `/history` (paginated: `page`, `limit` default 20) |
| GET | `/details` |
| PUT | `/details` |

### 8.4 `/api/seller/disputes` (`sellerDisputeRoutes.js`) — `protect, sellerOnly`

| Method | Path |
|--------|------|
| GET | `/` (paginated) |
| GET | `/:id` |
| POST | `/:id/respond` |
| POST | `/:id/messages` |

Both POST routes call `addDisputeMessage`.

### 8.5 `/api/seller/recoveries` (`sellerRecoveryRoutes.js`) — `protect, sellerOnly`

| Method | Path |
|--------|------|
| GET | `/` (paginated: `page`, `limit` default 20 max 100) |

### 8.6 `/api/seller` (`sellerRoutes.js`) — `protect, sellerOnly`

| Method | Path | Notes |
|--------|------|-------|
| GET | `/dashboard` | Returns fixed welcome payload from `req.user` |

### 8.7 `/api/seller/profile` (`sellerProfileRoutes.js`) — `protect, sellerOnly`

| Method | Path |
|--------|------|
| GET | `/` -> `getSellerProfile` |
| PUT | `/` -> `updateSellerProfile` |
| PATCH | `/` -> `updateSellerProfile` |

## 9. Customer, order and dispute routes

### 9.1 `/api/disputes` (`disputeRoutes.js`) — `protect, customerOnly`

| Method | Path |
|--------|------|
| POST | `/` (open dispute for a delivered order) |
| GET | `/` (paginated) |
| GET | `/:id` |
| PATCH | `/:id/refund-destination` |
| POST | `/:id/messages` |

### 9.2 `/api/seller/orders` (`orderRoutes.js`) — `protect, sellerOnly`

| Method | Path |
|--------|------|
| GET | `/` |
| GET | `/:id` |
| PATCH | `/:id/status` |
| PUT | `/:id/status` |

### 9.3 `/api/orders` (`customerOrderRoutes.js`) — `protect` only (controller checks `req.user.role === "customer"`)

| Method | Path | Notes |
|--------|------|-------|
| POST | `/checkout` | Body: `paymentMethod` (`COD` default or `WALLET`), optional `shippingName`, `shippingPhone`, `shippingAddress`; falls back to saved default address. Returns `201 { message, paymentMethod, count, orders }` |
| GET | `/` | Customer orders |
| GET | `/:id` | Customer order details |

## 10. Wallet routes

### 10.1 `/api/wallet` (`walletRoutes.js`) — `protect` + inline `customerOnly` (403 `CUSTOMER_ACCESS_REQUIRED`)

| Method | Path |
|--------|------|
| GET | `/` |
| POST | `/bank-accounts` |
| DELETE | `/bank-accounts/:accountId` |
| POST | `/deposits` |
| GET | `/deposits` |
| GET | `/transactions` |
| POST | `/deposits/:id/receipt` (multipart field `receipt`, 10 MB, PDF/JPEG/PNG/WebP) |

### 10.2 `/api/admin/wallet` — see 7.11.

## 11. Diagnostics route

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| POST | `/api/test-email` (`testEmailRoute.js`) | `protect, adminOnly` | Sends a test email to `EMAIL_TEST_RECIPIENT`; returns 503 when the variable is unset |

## 12. Permission and 2FA reference

Permissions enforced by routes: `manage_admins`, `manage_platform_settings`, `view_audit_logs`, `view_users`, `ban_users`, `view_seller_applications`, `view_seller_kyc`, `approve_sellers`, `reject_sellers`, `assign_seller_tiers`, `verify_genuine_badge`, `approve_products`, `suspend_products`, `manage_brands`, `manage_categories`, `edit_category_schemas`, `view_reviews`, `moderate_reviews`, `view_orders`, `manage_disputes`, `resolve_disputes`, `issue_refunds`, `process_payouts`, `manage_wallet_deposits`.

Declared in `config/adminPermissions.js` but not referenced by any route: `manage_support_tickets`.

2FA-required permissions (from `middleware/adminPermissionMiddleware.js`): `approve_sellers`, `process_payouts`, `resolve_disputes`, `issue_refunds`, `manage_wallet_deposits`.

## 13. Endpoint count

The route files declare **156 method+path route definitions** across 28 routers (verified with a static scan of `backend/routes/*.js`; `PUT` and `PATCH` aliases are counted separately). This count excludes `router.use()` middleware lines and the static `/api/products/media` `express.static` mount. See the final Phase 5 report for the breakdown by method and role.