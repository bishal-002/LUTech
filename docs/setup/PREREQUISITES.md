# LUTech — Prerequisites

Everything needed before installing LUTech on a new machine.

## 1. Required software

| Software | Minimum version | Purpose | Check with |
|----------|-----------------|---------|------------|
| Node.js | 20.x LTS | Runs the backend (CommonJS) and frontend tooling (Vite 8) | `node -v` |
| npm | 10.x | Installs dependencies from the two lockfiles | `npm -v` |
| MongoDB | 6.0+ | Database. A local server or an Atlas cluster both work. Transactions in the wallet/checkout tests require a replica set | `mongod --version` |
| Git | any recent | Clone and version control | `git --version` |

The frontend build (Vite 8) requires Node.js 20.19+ or 22.12+. Use the newest Node 20 LTS or Node 22 LTS. There is no `.nvmrc`; check with `node -v`.

## 2. Accounts

| Account | Needed for |
|----------|-----------|
| MongoDB Atlas (or a local MongoDB server) | The `MONGO_URI` connection string |
| A Gmail account with an app password | `EMAIL_USER` / `EMAIL_PASS` (Nodemailer transport) |
| Twilio (optional) | SMS OTP for seller KYC phone verification, via `services/smsService.js` |

## 3. Ports

| Port | Consumer |
|------|----------|
| 5000 | Express backend (`PORT` env variable, defaults to 5000) |
| 5173 | Vite dev server (`npm run dev` in `frontend/`) |

## 4. Node.js module systems

`backend/package.json` declares `"type": "commonjs"`, so backend code uses `require()`/`module.exports`. `frontend/package.json` declares `"type": "module"` with ESM. Keep both manifests untouched; changing `"type"` would break every relative `require` in the backend or every ESM `import` in the frontend.

## 5. Next step

Follow [Fresh installation](FRESH_INSTALLATION.md).