# LUTech

LUTech is a MERN-stack e-commerce marketplace for technology products (laptops, smartphones, headphones, smart watches, and accessories) with customer, seller, and administrator roles.

## Features

- Customer account registration with email OTP verification, profile, address book, wishlist, price alerts, owned devices, and notification preferences
- Moderated product catalog: categories (up to 3 levels), brands, devices, product variants, specifications, image/video upload, verification proofs, and device compatibility
- Cart and checkout with Cash on Delivery (COD) and wallet payments
- Wallet: bank-account storage (encrypted), deposit requests with receipts, admin approval, and a full transaction ledger
- Order lifecycle: pending, confirmed, processing, shipped, delivered, refused, cancelled, with per-seller split orders and commission snapshots
- Seller onboarding: application, KYC document upload, phone OTP verification, tier assignment, payout details, and a seller dashboard
- Customer reviews with admin moderation
- Disputes with customer/seller/admin messaging, resolutions, refunds, seller recovery deductions, and payouts
- Administrator workspace: user management, seller applications/KYC, product moderation, catalog management, order management, review moderation, disputes, refunds, payouts, wallet-deposit approval, team/admin profiles, audit logs, platform settings, and admin 2FA
- Background warranty-reminder scheduler
- Append-only audit logging across admin, seller, and customer actions

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite 8, react-router-dom 7, axios, Tailwind CSS 4, Astryx design system |
| Backend | Node.js (CommonJS), Express 5 |
| Database | MongoDB, Mongoose 9 |
| Auth | JSON Web Tokens (JWT), bcryptjs, admin 2FA (authenticator app / email OTP) |
| Email | Nodemailer (Gmail transport) |
| SMS | Twilio (seller KYC phone verification) |
| Uploads | Multer (memory) + filesystem storage |
| Test | Manually executed Node scripts under `backend/tests/` |

## Architecture Overview

```text
React SPA (frontend/)  <-->  Express API (backend/server.js)  <-->  MongoDB
  src/App.jsx routes           28 routers on /api/...
  src/services/*               controllers -> services
  src/api/axiosClient.js       JWT auth middleware
  localStorage JWT             multer -> public_uploads/ + private_uploads/
```

The frontend is a single-page app that talks only to the Express API. MongoDB is never accessed from the browser. All database access goes through Mongoose models.

See [System architecture](docs/architecture/SYSTEM_ARCHITECTURE.md).

## Repository Structure

```
LUTech/
├── backend/                  Express API (CommonJS)
│   ├── server.js             Startup entry, router mounts, health check
│   ├── config/               db.js, adminPermissions.js
│   ├── controllers/          33 controller modules
│   ├── routes/               28 route modules
│   ├── models/               21 model files (20 registered models + 1 embedded schema)
│   ├── services/             16 service modules
│   ├── middleware/           10 middleware modules
│   ├── jobs/                 warrantyReminderJob.js
│   ├── utils/                sendEmail.js
│   ├── scripts/              bootstrap/, migrations/, diagnostics/, probes/
│   ├── tests/                unit/, integration/, e2e/
│   ├── public_uploads/       Runtime public product media
│   ├── private_uploads/      Runtime private files (proofs, KYC, receipts)
│   └── .env.example          Backend variable names only
├── frontend/                 React SPA (ESM, Vite)
│   ├── index.html
│   ├── src/                  App.jsx, api/, services/, components/, pages/, context/, assets/
│   ├── vite.config.js
│   ├── .env.example          Frontend variable names only
│   └── package.json
└── docs/                     setup/, architecture/, api/, database/, development/, troubleshooting/, maintenance/
```

## Prerequisites

- Node.js 20.19+ or 22.12+ (for Vite 8; use the newest Node 20 LTS or Node 22 LTS)
- npm 10+
- MongoDB 6.0+ (local server or Atlas cluster; the wallet/checkout tests need a replica set)
- Git

See [Prerequisites](docs/setup/PREREQUISITES.md).

## Installation and Setup

Backend and frontend dependencies must be installed **separately**, each from its own folder.

```bash
# Backend
cd backend
npm install

# Frontend
cd frontend
npm install
```

### Create environment files

```bash
cd backend
cp .env.example .env
cd ../frontend
cp .env.example .env
```

On Windows PowerShell use `Copy-Item .env.example .env`. Fill in real values (see below).

See [Fresh installation](docs/setup/FRESH_INSTALLATION.md).

## Environment Configuration

### Backend (`backend/.env`)

| Variable | Required | Purpose |
|----------|----------|---------|
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | JWT signing secret |
| `EMAIL_USER` / `EMAIL_PASS` | Yes | Nodemailer Gmail credentials |
| `WALLET_ENCRYPTION_KEY` | For wallet | 64 hex chars; encrypts wallet bank account numbers |
| `PAYOUT_ENCRYPTION_KEY` | For payouts | Decodes to 32 bytes; encrypts payout/refund destinations |
| `ADMIN_2FA_ENCRYPTION_KEY` | For admin 2FA | Decodes to 32 bytes; encrypts admin authenticator secrets |
| `CLIENT_URL` | CORS/emails | Comma-separated allowed frontend origins |
| `PUBLIC_API_URL` | Media links | Public API base URL |
| `TWILIO_*` | SMS | Twilio credentials for seller KYC phone verification |
| `ADMIN_*` | Admin bootstrap | Bootstrap script inputs |
| Storage roots | Optional | `PRODUCT_PUBLIC_STORAGE_DIR`, `PRODUCT_PRIVATE_STORAGE_DIR`, `KYC_PRIVATE_STORAGE_DIR`, `WALLET_RECEIPT_STORAGE_DIR` |

**Never commit real `.env` values.** The three encryption keys must not be rotated without a verified backup and a tested re-encryption migration; changing them makes existing encrypted records unreadable. See [Backend environment setup](docs/setup/BACKEND_ENVIRONMENT.md).

### Frontend (`frontend/.env`)

| Variable | Required | Purpose |
|----------|----------|---------|
| `VITE_API_URL` | Yes | Base URL of the backend API including the `/api` prefix, e.g. `http://localhost:5000/api` |

See [Frontend environment setup](docs/setup/FRONTEND_ENVIRONMENT.md).

## Running Locally

### Backend

```bash
cd backend
npm install
npm run dev          # nodemon, auto-reload
# or npm start       # plain node
```

The backend listens on `PORT || 5000`. Health check: `http://localhost:5000/api/health`.

### Frontend

```bash
cd frontend
npm install
npm run dev          # Vite at http://localhost:5173
```

See [Local development startup](docs/setup/DEVELOPMENT_STARTUP.md).

## Build and Lint

| Command | Purpose |
|---------|---------|
| `cd frontend && npm run build` | Production build to `frontend/dist/` |
| `cd frontend && npm run preview` | Preview the production bundle |
| `cd frontend && npm run lint` | ESLint |
| `cd backend && npm start` | Production backend run |

See [Production build instructions](docs/setup/PRODUCTION_BUILD.md).

## Testing

Tests are manual Node scripts under `backend/tests/`; there is no `npm test` script.

```bash
cd backend
PHASE4_TEST_DB_NAME=<test-database> node tests/unit/checkout.test.js
```

`PHASE4_TEST_DB_NAME` must point at a dedicated test database; the script refuses to run against non-test databases. See [Scripts and tests](docs/development/SCRIPTS_AND_TESTS.md).

## Upload Storage

| Storage root | Default path | Env override |
|--------------|--------------|--------------|
| Public product media | `backend/public_uploads/products` | `PRODUCT_PUBLIC_STORAGE_DIR` |
| Private product proofs | `backend/private_uploads/product-proofs` | `PRODUCT_PRIVATE_STORAGE_DIR` |
| Private seller KYC | `backend/private_uploads` | `KYC_PRIVATE_STORAGE_DIR` |
| Private wallet receipts | `backend/private_uploads/wallet-deposit-receipts` | `WALLET_RECEIPT_STORAGE_DIR` |

Directories are created at runtime. Files are validated by magic bytes, stored under random UUID names, and never served outside their configured root. See [Upload and file-storage architecture](docs/architecture/UPLOAD_AND_FILE_STORAGE.md).

## Security Notes

- Passwords are hashed with bcryptjs. JWT access tokens expire after 1 day.
- Admin 2FA is required for the financial/dispute permissions (`approve_sellers`, `process_payouts`, `resolve_disputes`, `issue_refunds`, `manage_wallet_deposits`).
- Wallet bank accounts, payout details, refund destinations, and admin 2FA secrets are encrypted with their own keys.
- Audit logs are append-only and immutable.
- Do not rotate encryption keys without a verified backup and tested re-encryption migration.

See [Authentication and authorization](docs/architecture/AUTHENTICATION_AND_AUTHORIZATION.md).

## Troubleshooting

Common issues: MongoDB connection failures, missing environment variables, CORS misconfiguration, upload size/type failures, frontend-backend connectivity, and build issues.

See [Troubleshooting](docs/troubleshooting/TROUBLESHOOTING.md).

## Documentation

| Area | Document |
|------|----------|
| Setup | [Prerequisites](docs/setup/PREREQUISITES.md), [Fresh installation](docs/setup/FRESH_INSTALLATION.md) |
| Architecture | [System](docs/architecture/SYSTEM_ARCHITECTURE.md), [Frontend](docs/architecture/FRONTEND_ARCHITECTURE.md), [Backend](docs/architecture/BACKEND_ARCHITECTURE.md), [Auth](docs/architecture/AUTHENTICATION_AND_AUTHORIZATION.md), [Uploads](docs/architecture/UPLOAD_AND_FILE_STORAGE.md), [Wallet](docs/architecture/WALLET_AND_DEPOSIT_ARCHITECTURE.md) |
| API | [API reference](docs/api/API_REFERENCE.md), [Error handling](docs/api/ERROR_HANDLING.md) |
| Database | [Models](docs/database/MODELS.md) and per-model pages |
| Development | [Project structure](docs/development/PROJECT_STRUCTURE.md), [Scripts and tests](docs/development/SCRIPTS_AND_TESTS.md) |
| Maintenance | [Phase 1 audit documents](docs/maintenance/) |