# LUTech — Mongoose Models

Verified from `backend/models/*.js`, counting actual `mongoose.model(...)` registrations. The `backend/models/` directory contains **21 schema files**, which register **20 Mongoose models** and therefore **20 MongoDB collections**. `ProductCompatibility.js` is an embedded schema, not a model.

| Category | Count |
|----------|-------|
| Schema/model files in `backend/models/` | 21 |
| Registered Mongoose models (collections) | 20 |
| Embedded-only schema file (`ProductCompatibility.js`, used inside `Product`) | 1 |

## 1. Registered models and collections (20)

| File | Model | Collection | Primary references |
|------|-------|------------|--------------------|
| `User.js` | `User` | `users` | self-referential via `sellerId` / `customerId` in many models |
| `Product.js` | `Product` | `products` | `Brand`, `Category`, `User` (sellerId) |
| `Order.js` | `Order` | `orders` | `User` (customerId, sellerId, refusalRecordedBy), `Product` |
| `Review.js` | `Review` | `reviews` | `User` (customerId, sellerId), `Product`, `Order` |
| `Cart.js` | `Cart` | `carts` | `User` (userId), `Product` (productId) |
| `Wallet.js` | `Wallet` | `wallets` | `User` (customerId) |
| `WalletDeposit.js` | `WalletDeposit` | `walletdeposits` | `User` (customerId), `Wallet` (walletId) |
| `WalletTransaction.js` | `WalletTransaction` | `wallettransactions` | `Wallet` (walletId), `User` (customerId, performedBy) |
| `Payout.js` | `Payout` | `payouts` | `Order`, `User` (sellerId, customerId, processedBy) |
| `Refund.js` | `Refund` | `refunds` | `Dispute`, `Order`, `User`, `Wallet`, `WalletTransaction` |
| `Dispute.js` | `Dispute` | `disputes` | `Order`, `User` (customerId, sellerId), `Product`, `Refund` |
| `SellerRecovery.js` | `SellerRecovery` | `sellerrecoveries` | `Refund`, `User` (sellerId), `Order`, `Payout` |
| `SellerApplication.js` | `SellerApplication` | `sellerapplications` | `User` (userId) |
| `AdminProfile.js` | `AdminProfile` | `adminprofiles` | `User` (userId) |
| `AuditLog.js` | `AuditLog` | `auditlogs` | `User` (adminId, actorId) |
| `PlatformSettings.js` | `PlatformSettings` | `platformsettings` | `User` (updatedBy), `Brand` (masterBrands) |
| `Category.js` | `Category` | `categories` | self-reference via `parentCategory` |
| `Brand.js` | `Brand` | `brands` | (none) |
| `Device.js` | `Device` | `devices` | (none) |
| `WarrantyReminder.js` | `WarrantyReminder` | `warrantyreminders` | `Order`, `User` (customerId) |

**Registered model / collection count: 20.**

## 2. Embedded schemas and non-model exports

| File | Export | Used by | Not a collection because |
|------|--------|---------|--------------------------|
| `ProductCompatibility.js` | `productCompatibilitySchema` (bare Mongoose schema) | Embedded in `Product.compatibility` | No `mongoose.model(...)` call; no separate collection is registered for it |

`AuditLog.js` exports an object (`{ AuditLog, AUDIT_ACTIONS, AUDIT_TARGET_TYPES, NOTE_REQUIRED_ACTIONS }`) rather than the model directly; `Dispute.js` and `Review.js` attach static constants to the exported model. None of these change the collection count.

## 3. Relationships by domain

| Domain | Relationship | Type |
|--------|--------------|------|
| Users | `User` has many `Cart` items via `userId` | 1:N |
| Users | `User` has one `Wallet` via `customerId` | 1:1 |
| Users | `User` has many `WalletTransaction` via `customerId` | 1:N |
| Users | `User` has many `WalletDeposit` via `customerId` | 1:N |
| Users | `User` creates `Review` via `customerId`; sellers receive via `sellerId` | 1:N |
| Users | `User` opens `Dispute` as customer or seller | 1:N |
| Users | `User` has one `AdminProfile` via `userId` | 1:1 |
| Users | `User` writes `AuditLog` via `adminId`/`actorId` | 1:N |
| Users | `User` sells `Product` via `sellerId`/`seller` | 1:N |
| Users | `User` places `Order` via `customerId` | 1:N |
| Users | `User` sells to `Order` via `sellerId` | 1:N |
| Orders | `Order` has many `OrderItem` embedded | embedded |
| Orders | `Order` references `Product` (snapshot stored in order item) | ref + embedded |
| Orders | `Order` has one `Payout` via `orderId` | 1:1 |
| Orders | `Order` has one `Refund` via `orderId` | 1:1 |
| Orders | `Order` has one `Dispute` via `orderId` | 1:1 |
| Refunds | `Refund` links to `Dispute` via `disputeId` | 1:1 |
| Refunds | `Refund` links to `WalletTransaction` via `walletTransactionId` | 1:1 |
| Refunds | `SellerRecovery` links to `Refund` via `refundId` | 1:1 |
| Payments | `Wallet` gets credits/debits via `WalletTransaction` via `walletId` | 1:N |
| Catalog | `Product` belongs to `Category` via `categoryId` | N:1 |
| Catalog | `Product` belongs to `Brand` via `brandId` | N:1 |
| Catalog | `Product` embeds `ProductCompatibility` via compatibility field | embedded |
| Catalog | `Category` nested up to 3 levels via `parentCategory` | self-referencing tree |
| Warranty | `WarrantyReminder` linked to `Order` via `orderId` and `orderItemIndex` | N:1 |