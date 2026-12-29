# LUTech — Order, Dispute, Refund and Recovery Models

## Order (`orders`)

| Field | Type | Required | Default | Index | Notes |
|-------|------|----------|---------|-------|-------|
| `customerId` | ObjectId → User | Yes | — | index | |
| `sellerId` | ObjectId → User | Yes | — | index | |
| `items[]` | orderItemSchema[] | Yes | — | | min 1 item |
| `shippingName`, `shippingPhone`, `shippingAddress` | String | Yes | — | | |
| `subtotal`, `shippingFee`, `discount`, `totalAmount` | Number | | 0 | | shippingFee min 0, discount min 0 |
| `commissionRateSnapshot`, `payoutHoldDaysSnapshot`, `commissionBaseAmount`, `platformCommissionAmount`, `sellerNetAmount` | Number | | defaults | select: false | seller commission snapshots |
| `confirmedAt`, `expectedShipAt`, `shippedAt`, `deliveredAt`, `cancelledAt`, `refusedAt` | Date | | null | | performance timestamps |
| `cancelledBy` | String | | `""` | | enum: "", seller, customer, admin, system |
| `refusalRecordedBy` | ObjectId → User | | null | | who recorded COD refusal |
| `refusalNote` | String | | `""` | | ≤500 |
| `paymentMethod` | String | Yes | `"COD"` | | enum: COD, WALLET |
| `paymentStatus` | String | Yes | `"pending"` | | enum: pending, paid |
| `status` | String | Yes | `"pending"` | | enum: pending, confirmed, processing, shipped, delivered, refused, cancelled |

Indexes: customerId+createdAt, sellerId+createdAt, status+createdAt, sellerId+shippedAt, sellerId+confirmedAt, sellerId+cancelledBy+cancelledAt.

Order items embed a historical product snapshot (title, sku, attributes, image, brand, condition, warranty) plus name/price/unitPrice/image/quantity/subtotal.

## Dispute (`disputes`)

| Field | Type | Required | Default | Index | Notes |
|-------|------|----------|---------|-------|-------|
| `caseNumber` | String | Yes | auto DSP-xxx | unique, index | auto-generated |
| `orderId` | ObjectId → Order | Yes | — | unique, index | one dispute per order |
| `customerId`, `sellerId` | ObjectId → User | Yes | — | index each | |
| `reason` | String | Yes | — | | enum DISPUTE_REASONS |
| `description` | String | Yes | — | | min 20, max 3000 chars |
| `requestedResolution` | String | Yes | — | | enum: refund, replacement |
| `items[]` | embedded | Yes | — | | 1–50 items |
| `requestedRefundAmount` | Number | No | 0 | min: 0 | |
| `status` | String | No | `"awaiting_seller"` | index | enum DISPUTE_STATUSES |
| `messages[]` | embedded | No | `[]` | | max 200 messages |
| `sellerRespondedAt`, `resolvedAt` | Date | | null | | |
| `resolution` | embedded | | undefined | | decision/refund/rejected + note + amount + resolvedBy |
| `hasRefundDestination`, `refundDestination` | | | | select: false on destination | |
| `refundId` | ObjectId → Refund | | null | | |

Reasons: item_not_received, damaged_item, wrong_item, missing_items, not_as_described, defective_item, suspected_counterfeit, other.
Statuses: awaiting_seller, under_review, awaiting_customer, resolved, rejected, closed.
Resolution decisions: refund, replacement, rejected.

## Refund (`refunds`)

| Field | Type | Required | Default | Index | Notes |
|-------|------|----------|---------|-------|-------|
| `disputeId` | ObjectId → Dispute | Yes | — | unique, index | one refund per dispute |
| `orderId` | ObjectId → Order | Yes | — | unique, index | one refund per order |
| `customerId`, `sellerId` | ObjectId → User | Yes | — | index each | |
| `currency` | String | Yes | `"BDT"` | | enum: BDT only |
| `requestedAmount`, `approvedAmount`, `sellerRecoveryAmount`, `commissionReversalAmount` | Number | yes/no | defaults | min: 0 | |
| `refundDestination` | embedded | | undefined | select: false | bank/MFS destination |
| `status` | String | Yes | `"approved"` | index | enum: approved, completed, failed |
| `paymentMethod` | String | No | `""` | | enum: bank_transfer, mfs, wallet, "" |
| `walletId`, `walletTransactionId` | ObjectId | | null | | link to wallet credit |
| `transactionReference` | String | No | undefined | unique, sparse | ≤120 |
| `processedBy`, `processedAt` | ObjectId / Date | | null | | |
| `processingNote`, `failureReason` | String | | `""` | | ≤500 |

## SellerRecovery (`sellerrecoveries`)

| Field | Type | Required | Default | Index | Notes |
|-------|------|----------|---------|-------|-------|
| `refundId` | ObjectId → Refund | Yes | — | unique, index | one recovery per refund |
| `sellerId` | ObjectId → User | Yes | — | index | |
| `orderId` | ObjectId → Order | Yes | — | index | |
| `originalAmount`, `remainingAmount`, `recoveredAmount` | Number | Yes/yes/no | defaults | min: 0 | |
| `status` | String | Yes | `"pending"` | index | enum: pending, partially_recovered, recovered |
| `lastPayoutId` | ObjectId → Payout | | null | | |
| `recoveredAt` | Date | | null | | |