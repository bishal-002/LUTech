# LUTech — Pagination, Filtering and Validation

All verified from controller and middleware source.

## 1. Pagination

Server-side pagination via `page` and `limit` query parameters is implemented in the controllers listed below. The default and maximum limits vary by controller.

| Controller | Default page | Default limit | Max limit |
|------------|--------------|---------------|-----------|
| `productController.getProducts` | 1 | 12 | 100 |
| `reviewController` (product/customer/seller listings) | 1 | 10 | 50 |
| `disputeController` (customer/seller/admin listings) | 1 | 20 | 100 |
| `adminController.getAllUsers` | 1 | 10 | 100 |
| `adminPayoutController` | 1 | 20 | varies |
| `adminProfileController` | 1 | 10 | varies |
| `auditLogController.getAuditLogs` | 1 | 20 | varies |
| `productModerationController` | 1 | 20 | varies |
| `reviewModerationController` | 1 | 20 | 100 |
| `refundController` | 1 | 20 | 100 |
| `sellerRecoveryController` | 1 | 20 | 100 |
| `payoutController` | 1 | 20 | varies |
| `deviceController` | parsed | parsed | varies |
| `productCompatibilityController` | parsed | parsed | varies |

Responses include `page`, `limit`, `count` (current page) and `total`/`totalPages` where the controller computes them (e.g. `productController` returns `{ success, count, total, page, limit, totalPages, products }`).

## 2. Text search

Product listing supports a `search` query parameter matching `title`, `tags`, or `mpn` with case-insensitive regex (`productController.getProducts`). Mongoose text indexes also exist on `Product.title`/`tags` and on the `Device` brand/model/modelNumber/aliases fields.

## 3. Filtering

| Area | Mechanism |
|------|-----------|
| Products by category | `categoryId` query parameter (`productController.getProducts`) |
| Products by brand | `brandId` query parameter |
| Products by condition / region | `condition` / `regionVariant` query parameters |
| Products by seller | `sellerId` query parameter |
| Products by price | `minPrice` / `maxPrice` query parameters against variant prices |
| Product sorting | `sort` query parameter: `newest`, `oldest`, `price_low`, `price_high`, `name_asc`, `name_desc` |
| Public availability | Controller forces `$and: [{ $or: [{ moderationStatus: "approved" }, { moderationStatus: { $exists: false } }] }]` |
| Compatible products | `GET /api/products/compatible/:deviceId` matches `compatibility.devices.deviceId` |
| Seller's own products | `GET /api/products/mine` filters by the authenticated seller |
| Admin moderation queues | Status filters inside each admin controller (`pending_review`, `pending`, `on_hold`, etc.) |
| Seller recoveries | Filtered to the authenticated seller by `sellerId` |

## 4. Validation behavior

### Where validation happens

1. **Mongoose schemas** enforce types, enums, required fields, min/max, and custom validators (`backend/models/*.js`).
2. **Middleware** performs cross-field validation before controllers: `productValidationMiddleware.js` (product payloads, category specification templates), `productCompatibilityMiddleware.js` (compatibility mode/devices), `validateAdminTargetEmail.js` (admin email domain).
3. **Controllers** validate request bodies and return 400 with a human-readable `message`.

### Representative rules (verified)

| Rule | Source |
|------|--------|
| Product title 10–120 chars; description sanitized to 100–5,000 chars | `productValidationMiddleware.js`, `Product.js` |
| Exactly one `main` and one `ports` image, max 10 images | `Product.js` images validator |
| At least one variant; unique SKUs; one default variant when multiple | `Product.js` pre-validate |
| `salePrice` must be lower than `regularPrice` | `variantSchema` pre-validate |
| GTIN must be 8, 12, 13, or 14 digits when present | `Product.js` gtin validator |
| Order must contain 1+ items; discount cannot exceed subtotal + shipping | `Order.js` validators |
| Dispute description 20–3,000 chars; 1–50 items; max 200 messages | `Dispute.js` validators |
| Review rating integer 1–5; title 3–120; comment 10–3,000 | `Review.js` |
| Wallet deposit amount ≥ 1; unique `transactionReference` | `WalletDeposit.js` |
| Checkout payment method must be `COD` or `WALLET` | `checkoutController.js` |
| Customer profile: max 5 addresses, one default shipping/billing; BD phone format | `customerController.js`, `User.js` |
| KYC document max 5 MB, PDF/JPEG/PNG only | `sellerKycUploadMiddleware.js` |
| Wallet receipt max 10 MB, PDF/JPEG/PNG/WebP, magic-byte verified | `walletReceiptUploadMiddleware.js`, storage service |

## 5. Duplicate protection

| Guard | Enforcement |
|-------|-------------|
| One deposit credit per deposit | Partial unique index on `WalletTransaction.referenceId` where `type: "deposit"` |
| One purchase debit per order | Partial unique index where `type: "purchase"` |
| One refund credit per refund | Partial unique index where `type: "refund"` and `direction: "credit"` |
| One dispute per order | Unique index on `Dispute.orderId` |
| One refund per dispute / per order | Unique indexes on `Refund.disputeId` / `Refund.orderId` |
| One payout per order | Unique index on `Payout.orderId` |
| One seller application per user | Unique index on `SellerApplication.userId` |
| One review per customer/order/product | Unique index on `Review {customerId, orderId, productId}` |