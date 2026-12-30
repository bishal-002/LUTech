# LUTech Documentation

Documentation index for the LUTech project. Every page describes implemented behavior verified against the source code.

## Setup

| Document | Purpose |
|----------|---------|
| [PREREQUISITES.md](setup/PREREQUISITES.md) | Required software, accounts, ports |
| [FRESH_INSTALLATION.md](setup/FRESH_INSTALLATION.md) | Clone, install (backend and frontend separately), create `.env` files |
| [BACKEND_ENVIRONMENT.md](setup/BACKEND_ENVIRONMENT.md) | Backend environment variables, encryption-key warnings, admin bootstrap |
| [FRONTEND_ENVIRONMENT.md](setup/FRONTEND_ENVIRONMENT.md) | `VITE_API_URL` |
| [DEVELOPMENT_STARTUP.md](setup/DEVELOPMENT_STARTUP.md) | Run both apps locally, health check |
| [PRODUCTION_BUILD.md](setup/PRODUCTION_BUILD.md) | Build, preview, lint, production run |

## Architecture

| Document | Purpose |
|----------|---------|
| [SYSTEM_ARCHITECTURE.md](architecture/SYSTEM_ARCHITECTURE.md) | Overview, layers, request flow |
| [FRONTEND_ARCHITECTURE.md](architecture/FRONTEND_ARCHITECTURE.md) | Routes, guards, services, auth state |
| [BACKEND_ARCHITECTURE.md](architecture/BACKEND_ARCHITECTURE.md) | Startup, router mounting, error handling |
| [AUTHENTICATION_AND_AUTHORIZATION.md](architecture/AUTHENTICATION_AND_AUTHORIZATION.md) | JWT, roles, permissions, 2FA |
| [UPLOAD_AND_FILE_STORAGE.md](architecture/UPLOAD_AND_FILE_STORAGE.md) | Multer, storage roots, limits, serving |
| [WALLET_AND_DEPOSIT_ARCHITECTURE.md](architecture/WALLET_AND_DEPOSIT_ARCHITECTURE.md) | Wallet, deposits, ledger, checkout/refund integration |

## API

| Document | Purpose |
|----------|---------|
| [API_REFERENCE.md](api/API_REFERENCE.md) | Full route inventory (registered routers, auth, permissions) |
| [ERROR_HANDLING.md](api/ERROR_HANDLING.md) | Status codes and response shapes |
| [PAGINATION_FILTERING_VALIDATION.md](api/PAGINATION_FILTERING_VALIDATION.md) | Pagination, filters, validation and uniqueness rules |
| [LUTech - API Design Document.md](api/LUTech%20-%20API%20Design%20Document.md) | Historical Phase 1 MVP API design (outdated) |

## Database

| Document | Purpose |
|----------|---------|
| [MODELS.md](database/MODELS.md) | 21 model files: 20 registered Mongoose models (collections) plus 1 embedded schema, and relationships |
| [USER_MODEL.md](database/USER_MODEL.md) | `User` |
| [PRODUCT_MODEL.md](database/PRODUCT_MODEL.md) | `Product` |
| [WALLET_AND_DEPOSIT_MODELS.md](database/WALLET_AND_DEPOSIT_MODELS.md) | `Wallet`, `WalletDeposit`, `WalletTransaction` |
| [ORDER_AND_DISPUTE_MODELS.md](database/ORDER_AND_DISPUTE_MODELS.md) | `Order`, `Dispute`, `Refund`, `SellerRecovery` |
| [REMAINING_MODELS.md](database/REMAINING_MODELS.md) | Catalog, admin, KYC, platform, jobs models |
| [LUTech - Database Design Document.md](database/LUTech%20-%20Database%20Design%20Document.md) | Historical Phase 1 MVP database design (outdated) |

## Development

| Document | Purpose |
|----------|---------|
| [PROJECT_STRUCTURE.md](development/PROJECT_STRUCTURE.md) | Repository layout |
| [SCRIPTS_AND_TESTS.md](development/SCRIPTS_AND_TESTS.md) | Scripts, tests, safe execution conditions |
| [MIGRATIONS.md](development/MIGRATIONS.md) | Migration scripts |
| [DIAGNOSTICS_AND_PROBES.md](development/DIAGNOSTICS_AND_PROBES.md) | Read-only diagnostics and write-capable probes |
| [CODE_CONVENTIONS.md](development/CODE_CONVENTIONS.md) | Conventions from the existing code |
| [CONTRIBUTION_WORKFLOW.md](development/CONTRIBUTION_WORKFLOW.md) | Safe contribution and Git hygiene |

## Troubleshooting

| Document | Purpose |
|----------|---------|
| [TROUBLESHOOTING.md](troubleshooting/TROUBLESHOOTING.md) | MongoDB, env, uploads, connectivity, build issues |

## Maintenance (Phase 1 audit)

| Document | Purpose |
|----------|---------|
| [REPOSITORY_AUDIT.md](maintenance/REPOSITORY_AUDIT.md) | Phase 1 repository audit |
| [PROPOSED_PROJECT_STRUCTURE.md](maintenance/PROPOSED_PROJECT_STRUCTURE.md) | Proposed target structure |
| [FILE_MOVE_DELETE_MAP.md](maintenance/FILE_MOVE_DELETE_MAP.md) | File move/delete map |
| [SECURITY_AND_GIT_HYGIENE.md](maintenance/SECURITY_AND_GIT_HYGIENE.md) | Security findings and hygiene procedures |