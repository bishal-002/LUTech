# LUTech — Product Model (`Product.js`)

Collection: `products`

### Top-level fields

| Field | Type | Required | Default | Index | Notes |
|-------|------|----------|---------|-------|-------|
| `title` | String | Yes | — | — | 10–120 chars |
| `slug` | String | No | — | unique, sparse | generated from title + mpn |
| `brandId` | ObjectId → Brand | Yes | — | index | |
| `mpn` | String | Yes | — | — | uppercase, ≤100 chars |
| `categoryId` | ObjectId → Category | Yes | — | index | |
| `tags` | [String] | No | `[]` | — | max 8 tags, ≤25 chars each |
| `condition` | String | No | `"new_sealed"` | — | enum: new_sealed, open_box, manufacturer_refurbished, seller_refurbished, used_grade_a, used_grade_b |
| `conditionNotes` | String | No | `""` | — | ≤500 chars |
| `regionVariant` | String | No | `"Official Local Variant (BD)"` | — | enum of region variants |
| `gtin` | String | No | `""` | — | 8/12/13/14 digits |
| `verificationProof` | String | No | `""` | select: false | private proof storage key |
| `moderationStatus` | String | No | `"approved"` | index | enum: pending_review, approved, rejected, suspended |
| `moderationNote` | String | No | `""` | select: false | ≤500 chars |
| `moderatedBy` | ObjectId → User | No | `null` | — | |
| `moderatedAt` | Date | No | `null` | — | |
| `isGenuineVerified` | Boolean | No | `false` | index | |
| `genuineVerifiedBy` | ObjectId → User | No | `null` | — | |
| `genuineVerifiedAt` | Date | No | `null` | — | |
| `images` | [productImageSchema] | No | `[]` | — | max 10, exactly 1 main + 1 ports slot |
| `videoUrl` | String | No | `""` | — | valid http(s) URL |
| `highlights` | [String] | No | `[]` | — | 3–5 items, ≤100 chars each |
| `description` | String | Yes | — | — | min 100 chars |
| `averageRating` | Number | No | 0 | index | 0–5 |
| `reviewCount` | Number | No | 0 | — | |
| `boxContents` | [boxContentSchema] | No | `[]` | — | qty ≥ 1, item string |
| `plugType` | String | No | `""` | — | enum: US/UK/EU/Universal/"" |
| `includesAdapter` | Boolean | No | `false` | — | |
| `hasVariants` | Boolean | No | `false` | — | must match variants count |
| `variantOptions` | [variantOptionSchema] | No | `[]` | — | max 2 axes |
| `variants` | [variantSchema] | No | `[]` | — | at least 1 variant, unique SKUs |
| `warrantyType` | String | No | `"No Warranty"` | — | enum of warranty types |
| `warrantyDuration` | object | No | {value: null, unit: "Months"} | — | |
| `warrantyPolicy` | String | No | `""` | — | ≤300 chars |
| `returnPolicy` | String | No | `"Non-Returnable"` | — | enum of return policies |
| `shipping` | object | No | — | — | weightGrams, dimensions |
| `dispatchTime` | String | No | `"1–2 Business Days"` | — | enum including Pre-Order |
| `preorderReleaseDate` | Date | No | `null` | — | |
| `specifications` | [specificationSchema] | No | `[]` | — | group/key/label/value |
| `compatibility` | productCompatibilitySchema | No | not_applicable | indexes on devices.deviceId, mode | embedded |
| `sellerId` | ObjectId → User | Yes | — | index | also `seller` legacy field |
| `seller` | ObjectId → User | No | `null` | — | legacy reference |
| `name`, `price`, `image` | legacy fields | No | defaults | — | frontend compatibility |

### Indexes

- `title` text + `tags` text
- `categoryId`, `createdAt -1`
- `brandId`
- `sellerId`
- `variants.sku`
- `moderationStatus`, `createdAt -1`
- `compatibility.devices.deviceId`, `compatibility.mode`
- `averageRating -1`, `reviewCount -1`

### Validation hooks

- `pre("validate")`: syncs legacy name/title/image/price, generates slug, pushes legacy variant when variants empty, enforces one default variant per product, unique SKUs within product, variant count matching hasVariants, conditionNotes required for non-sealed, warrantyDuration required when warranty offered, Pre-Order requires release date, syncs sellerId/seller legacy fields