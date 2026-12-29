# LUTech — Project Structure

Verified from the repository directory tree.

## 1. Root level

| Path | Purpose |
|------|---------|
| `README.md` | Project entry point (rewritten, UTF-8) |
| `.gitignore` | Repository-level ignore rules (all lines currently commented out) |
| `backend/` | Express API (CommonJS, Node.js) |
| `frontend/` | React SPA (Vite, ESM) |
| `docs/` | Documentation |

## 2. Backend (`backend/`)

| Path | Contents |
|------|----------|
| `server.js` | Startup entry, 28 router mounts, `/` and `/api/health`, error handler |
| `package.json` / `package-lock.json` | Scripts `start` / `dev`; dependencies |
| `.env.example` | Backend variable names only |
| `config/` | `db.js`, `adminPermissions.js` |
| `controllers/` | 33 controller modules |
| `routes/` | 28 route modules |
| `models/` | 21 Mongoose model files |
| `services/` | 16 service modules |
| `middleware/` | 10 middleware modules |
| `jobs/` | `warrantyReminderJob.js` |
| `utils/` | `sendEmail.js` |
| `scripts/bootstrap/` | `bootstrapSuperAdmin.js`, `createAdmin.js` |
| `scripts/migrations/` | 7 migration scripts (indexes and data migrations) |
| `scripts/diagnostics/` | `mongoCheck.js`, `syntaxCheck.js`, `testConnection.js`, `returnShape.js` |
| `scripts/probes/` | `driverProbe.js`, `returnShape.js` |
| `tests/unit/` | `checkout.test.js` |
| `tests/integration/` | `checkoutController.integration.test.js` |
| `tests/e2e/` | `controller.e2e.test.js` |
| `private_uploads/` | Runtime private storage (product proofs, KYC docs, wallet receipts) |
| `public_uploads/` | Runtime public product media (images, videos) |

## 3. Frontend (`frontend/`)

| Path | Contents |
|------|----------|
| `index.html` | Vite SPA shell |
| `main.jsx` | React entry, imports `index.css` and `App` |
| `App.jsx` | Full route table + inline role guards |
| `index.css` | Global Tailwind styles |
| `vite.config.js` | React + Tailwind plugins, no aliases |
| `eslint.config.js` | ESLint flat config |
| `package.json` / `package-lock.json` | Scripts `dev` / `build` / `lint` / `preview` |
| `.env.example` | Frontend variable names only |
| `public/` | favicon.svg, icons.svg |
| `src/api/axiosClient.js` | Shared axios instance |
| `src/context/AuthContext.jsx` | Auth state + `hasPermission` |
| `src/services/` | 9 domain service modules |
| `src/components/` | 17 shared + role-specific components |
| `src/pages/{public,customer,seller,admin}/` | 50 pages |
| `src/assets/` | category images, banners, hero images |

## 4. Docs (`docs/`)

| Folder | Contents |
|--------|----------|
| `setup/` | Prerequisites, fresh installation, backend/frontend env, dev startup, production build |
| `architecture/` | System, frontend, backend, auth, uploads, wallet/deposit |
| `api/` | API reference, error handling, pagination/filtering/validation |
| `database/` | Model inventory, User, Product, Wallet/Deposit, Order/Dispute, remaining models |
| `development/` | Project structure, scripts/tests, conventions, migrations |
| `troubleshooting/` | Common setup/runtime issues |
| `maintenance/` | Four Phase 1 audit documents (preserved as-is) |