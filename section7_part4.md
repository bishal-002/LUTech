├── services/
│   ├── admin/
│   │   ├── adminPolicyService.js            → from backend/services/adminPolicyService.js
│   │   ├── adminSecurityService.js          → from backend/services/adminSecurityService.js
│   │   └── auditLogService.js               → from backend/services/auditLogService.js
│   ├── auth/
│   │   └── smsService.js                    → from backend/services/smsService.js
│   ├── order/
│   │   └── warrantyService.js               → from backend/services/warrantyService.js
│   ├── payout/
│   │   ├── payoutEncryptionService.js     → from backend/services/payoutEncryptionService.js
│   │   └── payoutService.js                   → from backend/services/payoutService.js
│   ├── platform/
│   │   └── platformSettingsService.js       → from backend/services/platformSettingsService.js
│   ├── product/
│   │   ├── productNotificationService.js    → from backend/services/productNotificationService.js
│   │   ├── productStorageService.js         → from backend/services/productStorageService.js
│   │   └── productValidationService.js      → from backend/services/productValidationService.js
│   ├── seller/
│   │   ├── sellerKycService.js              → from backend/services/sellerKycService.js
│   │   ├── sellerKycStorageService.js       → from backend/services/sellerKycStorageService.js
│   │   └── sellerMetricsService.js          → from backend/services/sellerMetricsService.js
│   └── wallet/
│       ├── walletMoneyService.js            → from backend/services/walletMoneyService.js
│       └── walletReceiptStorageService.js   → from backend/services/walletReceiptStorageService.js
├── scripts/
│   ├── bootstrap/
│   │   ├── bootstrapSuperAdmin.js
│   │   └── createAdmin.js
│   ├── diagnostics/
│   │   ├── mongoCheck.js
│   │   ├── syntaxCheck.js
│   │   └── testConnection.js
│   ├── migrations/
│   │   ├── createDisputeRefundIndexes.js
│   │   ├── createReviewIndexes.js
│   │   ├── createWalletPurchaseIndex.js
│   │   ├── createWalletRefundIndex.js
│   │   ├── migrateAdminFullName.js
│   │   ├── migrateAdminIntegrations.js
│   │   └── migratePayoutDetails.js
│   └── probes/
│       ├── driverProbe.js
│       └── returnShape.js
├── tests/
│   ├── e2e/
│   │   └── controller.e2e.test.js
│   ├── integration/
│   │   └── checkoutController.integration.test.js
│   └── unit/
│       └── checkout.test.js
├── private_uploads/                         (preserved – Section 2)
│   ├── product-proofs/
│   └── seller-kyc/
└── public_uploads/                              (preserved – Section 2)
    └── products/
```