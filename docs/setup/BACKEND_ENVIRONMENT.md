# LUTech — Backend Environment Setup

How to configure `backend/.env` from `backend/.env.example`. Variable names and behavior are verified against the actual source files listed in each section.

## 1. Create the file

```bash
cd backend
cp .env.example .env
```

## 2. Required variables

The backend fails to start or to serve requests without these:

| Variable | Required | Purpose | Verified in |
|----------|----------|---------|-------------|
| `MONGO_URI` | Yes | MongoDB connection string. `config/db.js` throws at startup if missing | `backend/config/db.js` |
| `JWT_SECRET` | Yes | JWT signing secret. `middleware/authMiddleware.js` returns HTTP 500 "Authentication service is not configured" if missing | `backend/middleware/authMiddleware.js` |
| `EMAIL_USER` | Yes | Sending email account (Nodemailer Gmail transport) | `backend/utils/sendEmail.js`, `services/adminSecurityService.js` |
| `EMAIL_PASS` | Yes | App password / SMTP credential for `EMAIL_USER` | `backend/utils/sendEmail.js`, `services/adminSecurityService.js` |
| `WALLET_ENCRYPTION_KEY` | Yes for wallet features | Encrypts wallet bank-account numbers; must be exactly 64 hex characters (AES-256-GCM) | `backend/controllers/walletController.js` |
| `PAYOUT_ENCRYPTION_KEY` | Yes for payout/refund flows | Encrypts payout and refund-destination account details; must decode to 32 bytes | `backend/services/payoutEncryptionService.js` |
| `ADMIN_2FA_ENCRYPTION_KEY` | Yes for admin 2FA enrollment | Encrypts admin authenticator secrets; must decode to exactly 32 bytes | `backend/services/adminSecurityService.js` |

## 3. Optional variables with defaults

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `5000` | HTTP port (`backend/server.js`) |
| `CLIENT_URL` | CORS allows all origins | Comma-separated frontend origins for CORS and email links (`backend/server.js`) |
| `PUBLIC_API_URL` | none | Public base URL of the API, used when building absolute media links |
| `EMAIL_TEST_RECIPIENT` | none | Recipient for `POST /api/test-email` (admin-only diagnostics route) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | none | Values used by `scripts/bootstrap/createAdmin.js` and `scripts/bootstrap/bootstrapSuperAdmin.js` |
| `ADMIN_PASSWORD_MAX_AGE_DAYS` | 90 | Max admin password age before forced change (`services/adminPolicyService.js`) |
| `ADMIN_ALLOWED_EMAIL_DOMAINS` | none | Comma-separated official domains permitted for admin accounts |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_MESSAGING_SERVICE_SID` | none | SMS OTP for seller KYC phone verification (`services/smsService.js`) |
| `PRODUCT_PUBLIC_STORAGE_DIR` | `backend/public_uploads/products` | Public product media root (`services/productStorageService.js`) |
| `PRODUCT_PRIVATE_STORAGE_DIR` | `backend/private_uploads/product-proofs` | Private proof root (`services/productStorageService.js`) |
| `KYC_PRIVATE_STORAGE_DIR` | `backend/private_uploads` | Private seller KYC root (`services/sellerKycStorageService.js`) |
| `WALLET_RECEIPT_STORAGE_DIR` | `backend/private_uploads/wallet-deposit-receipts` | Private wallet-receipt root (`services/walletReceiptStorageService.js`) |
| `WARRANTY_REMINDER_INTERVAL_MS` | value in `jobs/warrantyReminderJob.js` | Warranty reminder scheduler tick interval |
| `PHASE4_TEST_DB_NAME` | none | Dedicated test database name required by backend test scripts |

## 4. Encryption keys: changing them breaks encrypted records

`WALLET_ENCRYPTION_KEY`, `PAYOUT_ENCRYPTION_KEY`, and `ADMIN_2FA_ENCRYPTION_KEY` encrypt stored data with AES-256-GCM. Changing any of them without a verified backup and a tested re-encryption migration makes existing encrypted records permanently unreadable:

1. `WALLET_ENCRYPTION_KEY` protects saved bank-account numbers (`Wallet.bankAccounts.accountNumberEncrypted`). Changing it makes saved bank accounts undecryptable.
2. `PAYOUT_ENCRYPTION_KEY` protects payout details and refund destinations. Changing it breaks payout processing and refund-destination reads.
3. `ADMIN_2FA_ENCRYPTION_KEY` protects admin authenticator secrets. Changing it locks admins out of 2FA.

The repository contains no re-encryption utility. Changing a key is a migration project: verified backup first, then a tested decrypt-with-old-key/re-encrypt-with-new-key migration, then the swap. The Phase 1 audit document [SECURITY_AND_GIT_HYGIENE.md](../maintenance/SECURITY_AND_GIT_HYGIENE.md#10-encryption-key-rotation-considerations) records the same requirement.

## 5. CORS behavior

`backend/server.js` splits `CLIENT_URL` on commas and trims each origin. With `CLIENT_URL` unset, CORS allows all origins (`origin: true`) with credentials enabled. In production set `CLIENT_URL` to the exact frontend origin(s).

## 6. Admin bootstrap

`scripts/bootstrap/createAdmin.js` reads `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` from the environment and resolves dotenv from the current working directory, so run it from `backend/`. `scripts/bootstrap/bootstrapSuperAdmin.js` loads `backend/.env` explicitly, takes the target email as `process.argv[2]`, and refuses to run if any AdminProfile already exists.