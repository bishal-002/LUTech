# LUTech — User Model (`User.js`)

Collection: `users`

### Top-level fields

| Field | Type | Required | Default | Index/Unique | Notes |
|-------|------|----------|---------|--------------|-------|
| `name` | String | Yes | — | — | 2–100 chars |
| `fullName` | String | No | `undefined` | — | 2–80 chars |
| `email` | String | Yes | — | unique, index | trim, lowercase, ≤254 chars |
| `password` | String | Yes | — | select: false | hashed via bcryptjs |
| `role` | String | Yes | `"customer"` | index | enum: customer, seller, admin |
| `isVerified` | Boolean | No | `false` | index | email verification |
| `otp`, `otpExpires` | String / Date | No | — | select: false | OTP fields |
| `otpAttempts`, `otpLastSentAt`, `otpSendCount`, `otpSendWindowStart` | various | No | defaults | select: false | rate-limiting |
| `address` | String | No | `""` | — | ≤500 chars |
| `phone` | String | No | `undefined` | unique, sparse | ≤20 chars |
| `googleId` | String | No | `undefined` | unique, sparse, select: false | OAuth |
| `status` | String | No | `"active"` | index | enum: active, suspended, deactivated |
| `isPhoneVerified` | Boolean | No | `false` | — | |
| `avatarUrl` | String | No | `""` | — | ≤2048 chars |
| `lastLoginAt` | Date | No | `null` | — | |
| `sellerStatus` | String | No | `"not_applicable"` | index | enum: not_applicable, pending, approved, rejected, suspended |
| `verificationStatus` | String | No | `"not_submitted"` | index | enum: not_submitted, pending_review, approved, rejected, suspended |
| `adminReviewNote` | String | No | `""` | select: false | ≤1000 chars |
| `storeName`, `storeSlug`, `logoUrl`, `bannerUrl`, `tagline`, `about`, `storeDescription`, `sellerType` | various | No | defaults | `storeSlug`: unique, sparse | seller fields |
| `specialties` | [String] | No | `[]` | — | max 5 items |
| `publicAddress` | object | No | defaults | — | country default Bangladesh |
| `supportHours` | object | No | defaults | — | days of week |
| `supportPhone`, `supportEmail` | String | No | `""` | — | seller contact |
| `warehouseAddress` | object | No | defaults | select: false | private pickup address |
| `kyc` | object | No | defaults | select: false | private seller KYC |
| `sellerKycPhoneOtp` | object | No | defaults | select: false | phone OTP state |
| `payout` | object | No | defaults | select: false | bank account / MFS |
| `commissionRate` | Number | No | 0 | select: false | 0–100 |
| `defaults` | object | No | defaults | — | dispatch time, return/warranty policy |
| `metrics` | object | No | defaults | — | reviews, ratings, fulfilment |
| `sellerApplication` | object | No | defaults | — | application state |

### Sub-documents (embedded)

- `addresses[]`: customerAddressSchema — up to 5 addresses with labels Home/Office/Campus Hostel/Other
- `wishlist[]`: customerWishlistSchema — productId + variantSku, auto-populates Product
- `priceAlerts[]`: customerPriceAlertSchema — productId, variantSku, targetPrice ≥ 0, notifyOnRestock
- `ownedDevices[]`: ownedDeviceSchema — brand/model/category
- `recentlyViewed[]`: Product ObjectId refs, max 12
- `billingProfile`: companyName ≤120, binNumber ≤30
- `preferences`: orderUpdatesSms, priceDropEmails, restockEmails, warrantyExpiryReminders (booleans)
- `customerMetrics`: deliveredOrders, refusedCodOrders, totalSpent

### Validation hooks

- `pre("validate")`: normalizes email (trim + lowercase), enforces one default shipping/billing address, truncates recentlyViewed to 12, syncs storeDescription/about/phone fields, generates storeSlug from storeName, validates NID (10/13/17 digits or 6–20 char passport), validates sellerType public address
- `index(role, verificationStatus)`, `index(role, sellerStatus)`