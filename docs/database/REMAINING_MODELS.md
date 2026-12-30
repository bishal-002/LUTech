# LUTech — Remaining Models (Catalog, Admin, KYC, Platform, Jobs)

Contains 9 registered Mongoose models (Brand, Category, Device, AdminProfile, AuditLog, PlatformSettings, WarrantyReminder, SellerApplication, Payout) plus the `ProductCompatibility` embedded schema, which is not a collection on its own.

## Catalog models

### Brand (`brands`)
- `name` required, ≤80 chars
- `slug` required, unique, lowercase
- `description` ≤500 chars
- `logo`, `isVerified`, `isActive`, `isGeneric` booleans/strings
- Index on `name`

### Category (`categories`)
- `name` required, ≤80 chars
- `slug` required, unique, lowercase
- `description` ≤500 chars
- `parentCategory` ObjectId → Category (self-reference, default null)
- `level` Number 1–3, default 1
- `image`, `isActive` (default true), `sortOrder`
- `specificationTemplate[]`: group, key, label (required), inputType enum text/number/boolean/select/multiselect, options, unit, required, filterable, displayOrder
- Validates hierarchy: max 3 levels, no self-parent, no cycles
- Indexes: parentCategory+isActive, name

### Device (`devices`)
- `deviceType` enum smartphone/tablet/laptop/desktop/smartwatch/gaming_console/television/camera/audio_device/printer/router/other
- `brand`, `model` required strings
- `modelNumber` uppercase
- `slug` unique, lowercase
- `aliases[]` max 20 strings
- `releaseYear` 1970–2100
- `notes` ≤500 chars
- `isActive` default true
- Indexes: deviceType+brand+model, isActive+deviceType+brand, text search on brand/model/modelNumber/aliases

### ProductCompatibility (embedded schema, used inside Product)
- `mode` enum: not_applicable, universal, specific
- `devices[]`: deviceId → Device (required), level enum full/partial, notes ≤300
- Validates: specific mode requires ≥1 device; other modes forbid device entries; no duplicate deviceId

## Admin, KYC, platform, job models

### AdminProfile (`adminprofiles`)
- `userId` ObjectId → User, required, unique
- `adminRole` enum: super_admin, catalog_moderator, kyc_verifier, support_agent
- `permissions[]` from ADMIN_PERMISSIONS list, no duplicates
- `department` enum: Operations/Trust & Safety/Catalog & Merchandising/Finance/Engineering
- `status` enum: active/suspended/revoked, default active, index
- `security` sub-schema: 2FA enabled/method/encrypted secrets, challenge state, IP whitelist (max 20), passwordChangedAt, last login IP/UA
- `metrics` sub-schema: sellersReviewed, productsModerated, disputesResolved, reviewsModerated
- Index: adminRole + status

### AuditLog (`auditlogs`)
- Immutable audit records; `pre("save")` throws on modification; pre hooks block update/delete operations
- `adminId`, `actorId` ObjectId → User (immutable)
- `actorRole` enum: admin/seller/customer/system, default admin, immutable
- `action` enum AUDIT_ACTIONS (immutable)
- `targetType` enum AUDIT_TARGET_TYPES, `targetId` ObjectId (immutable)
- `changes.before/after` Mixed (immutable)
- `note` required for specific actions (REVIEW_REJECTED, PRODUCT_SUSPENDED, etc.), max 500 chars
- Indexes: adminId+createdAt, actorId+createdAt, targetType+targetId+createdAt, action+createdAt

### PlatformSettings (`platformsettings`)
- Single document, `settingKey` enum "global", unique, immutable
- `defaultCommissionRate` 0–100, max two decimals, default 5 (alias commissionRate)
- `autoApproveProducts` boolean
- `codMaxOrderAmount` safe integer ≥ 1, default 50000 BDT
- `maxRefusedCodAllowed` integer 1–100, default 2
- `payoutHoldDays` integer 0–365, default 7
- `masterBrands[]` ObjectId → Brand, max 500 unique
- `updatedBy` ObjectId → User

### WarrantyReminder (`warrantyreminders`)
- `orderId` → Order, `customerId` → User, `orderItemIndex` integer ≥ 0
- `productTitle`, `variantSku`, `warrantyType`, `warrantyExpiresAt`
- `reminderDaysBefore` enum 30/7/1
- `dueAt`, `nextAttemptAt` indexes
- `status` enum: pending/processing/sent/skipped/failed/dead, default pending
- `attempts`, `lockedAt`, `lastAttemptAt`, `sentAt`, `lastError`
- Index: orderId+orderItemIndex+reminderDaysBefore unique; status+dueAt+nextAttemptAt

### SellerApplication (`sellerapplications`)
- `userId` → User, unique index (one application per user)
- `businessName`, `businessDescription`, `phone`, `businessAddress` required
- `status` enum: pending/approved/rejected
- `reviewedBy`, `reviewedAt`, `rejectionReason`
- Indexes: userId unique, status+createdAt, reviewedBy

### Payout (`payouts`)
- `orderId` → Order, unique index (one payout per order)
- `sellerId`, `customerId` → User
- `currency` BDT, `grossAmount`, `commissionRate`, `commissionAmount`, `sellerEarningsAmount`, `recoveryDeduction`, `refundDeduction`, `refundedGrossAmount`, `netAmount`
- `holdDays` 0–365, `eligibleAt` index
- `status` enum: on_hold/available/paid/cancelled, default on_hold
- `disputeHold` boolean blocks release
- `paymentMethod`, `destinationLast4`, `transactionReference` sparse unique
- `processedBy` → User, `paidAt`