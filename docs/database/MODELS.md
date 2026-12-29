# LUTech — Mongoose Models

Verified from `backend/models/*.js`. The application has **21 Mongoose models** mapping to 21 MongoDB collections.

## 1. Complete model inventory

| File | Collection | Primary references |
|------|------------|--------------------|
| `User.js` | `users` | self-referential via `sellerId` / `customerId` in many models |
| `Product.js` | `products` | `Brand`, `Category`, `User` (sellerId) |
| `Order.js` | `orders` | `User` (customerId, sellerId, refusalRecordedBy), `Product` |
| `Review.js` | `reviews` | `User` (customerId, sellerId), `Product`, `Order` |
| `Cart.js` | `carts` | `User` (userId), `Product` (productId) |
| `Wallet.js` | `wallets` | `User` (customerId) |
| `WalletDeposit.js` | `walletdeposits` | `User` (customerId), `Wallet` (walletId) |
| `WalletTransaction.js` | `wallettransactions` | `Wallet` (walletId), `User` (customerId, performedBy) |
| `Payout.js` | `payouts` | `Order`, `User` (sellerId, customerId, processedBy) |
| `Refund.js` | `refunds` | `Dispute`, `Order`, `User`, `Wallet`, `WalletTransaction` |
| `Dispute.js` | `disputes` | `Order`, `User` (customerId, sellerId), `Product`, `Refund` |
| `SellerRecovery.js` | `sellerrecoveries` | `Refund`, `User` (sellerId), `Order`, `Payout` |
| `SellerApplication.js` | `sellerapplications` | `User` (userId) |
| `AdminProfile.js` | `adminprofiles` | `User` (userId) |
| `AuditLog.js` | `auditlogs` | `User` (adminId, actorId) |
| `PlatformSettings.js` | `platformsettings` | `User` (updatedBy), `Brand` (masterBrands) |
| `Category.js` | `categories` | self-reference via `parentCategory` |
| `Brand.js` | `brands` | (none) |
| `Device.js` | `devices` | (none) |
| `ProductCompatibility.js` | `productcompatibilities` | `Device` |
| `WarrantyReminder.js` | `warrantyreminders` | `Order`, `User` (customerId) |

**Model count: 21.**

`ProductCompatibility.js` exports a bare Mongoose schema (used embedded inside `Product`); `WarrantyReminder.js` exports its model as named export plus the model.

## 2. Relationships by domain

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