# LUTech — API Error Handling

Standard response shape across all endpoints: `{ message: "human-readable explanation", code?: "machine key", ...other fields }`.

## 1. Status code summary

| 4-digit code | Category | Notes |
|-------------|----------|-------|
| 400 | Client error: malformed payload, validation failure, missing/invalid data |
| 401 | Not authenticated: missing/invalid JWT, session expired |
| 403 | Authorization failure: role or permission insufficient |
| 404 | Resource not found, or access denied (not found) |
| 409 | Conflict: duplicate transaction reference, refused COD limit reached, COD maximum exceeded |
| 500 | Server error: unexpected condition, often a logged `console.error` |

## 2. Error detail fields

Only `message` is guaranteed on every response. Additional fields appear when the controller code sets them:

| Field | Meaning | Source |
|-------|---------|--------|
| `code` | Machine-readable identifier for common failure modes (e.g. `SESSION_EXPIRED`, `ADMIN_2FA_REQUIRED`, `ADMIN_IP_NOT_ALLOWED`, `ADMIN_ACCESS_REVOKED`, `ADMIN_PROFILE_MISSING`, `ADMIN_PASSWORD_EXPIRED`) | `middleware/authMiddleware.js`, `middleware/adminPermissionMiddleware.js` |
| `requiredPermission` | Named when `requireAdminPermission` rejects the request | `middleware/adminPermissionMiddleware.js` |
| `attemptsRemaining` | Remaining 2FA code attempts | `middleware/authMiddleware.js` admin login flow |
| `paymentMethod` | Included in checkout responses | `checkoutController.js` |
| `count` | Number of orders returned | `checkoutController.js` |

## 3. 409 Conflict responses

These endpoints have database-level unique guards and return 409 when violated:

| Endpoint | Guard | Field |
|----------|-------|-------|
| `POST /api/wallet/deposits/:id/receipt` (re-creation) | Partial unique index on `WalletTransaction.referenceId` + `type: "deposit"` | `transactionReference` |
| `POST /api/wallet/deposits/:id/receipt` (duplicate purchase) | Partial unique index on `WalletTransaction.referenceId` + `type: "purchase"` | `referenceId` (order._id) |
| `POST /api/refunds` (duplicate) | Unique index on `Refund.transactionReference` (sparse) | `transactionReference` |
| Checkout duplicate | Duplicate ledger entries within the same session | See `checkoutController.js` catch block |

## 4. Never expose internal details

The catch block in `checkoutController.js` (lines 886–911) explicitly sanitises 409/500 responses so that raw MongoDB error objects (`codeName !== "OK"`) do not leak to the client.
*** Add File: docs/api/PAGINATION_FILTERING_VALIDATION.md
# LUTech — Pagination, Filtering and Validation

All verified from controller and middleware source.

## 1. No server-side pagination

The current API returns full collections. The frontend applies client-side limits:

| Feature | Details |
|---------|---------|
| Product listing | `GET /api/products` returns all matching products. The frontend limits to 24 per page in the UI. |
| Review listing | `GET /api/reviews/product/:productId` returns all reviews for that product. |
| Order listing (admin) | `GET /api/admin/orders` returns all orders matching the status filter. |
| Wallet deposits (admin) | `GET /api/admin/wallet-deposits` returns all pending/approved/rejected deposits. |

## 2. Text search

Mongoose text indexes exist on:

- `Product.title` and `Product.tags` (query via `?q=search-term`)
- `Dispute.description` and `Dispute.reason`

Results are not paginated; the frontend displays a subset.

## 3. Category and brand filtering

`GET /api/products?categoryId=<ObjectId>` and `GET /api/products?brandId=<ObjectId>` are supported; results are unsorted and un-paginated.

## 4. Validation rules (controller-side)

| Field | Rule | Source |
|-------|------|--------|
| Product name/slug | 2–100 chars; title and mpn uppercase | `productRoutes.js` + `productValidationMiddleware.js` |
| GTIN | 8, 12, 13, or 14 digits, or empty/null accepted | `productValidationMiddleware.js` |
| Product price | Must be ≥ 0; if > 0 and has a salePrice, salePrice < regularPrice | `productRoutes.js` pre-validation |
| Product description | 100–5,000 chars after sanitize-html | `productValidationMiddleware.js` |
| Product image slots | Exactly 1 main + 1 ports image, max 10 total | `productRoutes.js` schema validate |
| Product variant SKU | Trimmed, uppercase, ≤ 50 chars | `productRoutes.js` |
| Product variant max order qty | Integer ≥ 1, or null if no limit | `variantSchema.pre("validate")` |
| Order quantity | Integer ≥ 1 | `orderItemSchema` |
| Order discount | Must be ≥ 0 and ≤ order subtotal + shippingFee | `orderSchema.pre("validate")` |
| Order shippingFee | Must be ≥ 0 | `orderSchema.pre("validate")` |
| Commission rate | Must be between 0 and 100 inclusive | `orderSchema.pre("validate")` |
| Admin password age | Validated against `ADMIN_PASSWORD_MAX_AGE_DAYS` from env | `services/adminPolicyService.js` |
| Two-factor OTP | 6-digit numeric for authenticator app or email OTP verification | `authController.js` |
| Wallet bank account number encrypted | Must be exactly 64 hex chars (`WALLET_ENCRYPTION_KEY`) decoded to 32 bytes | `payoutEncryptionService.js`, `walletController.js` |
| Payout encryption key | Must decode to 32 bytes | `payoutEncryptionService.js` |
| Admin 2FA encryption key | Must decode to 32 bytes | `adminSecurityService.js` |