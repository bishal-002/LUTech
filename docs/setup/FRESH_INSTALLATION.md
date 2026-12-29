# LUTech — Fresh Installation

Steps for cloning LUTech onto a new laptop and getting both apps running.

## 1. Clone the repository

Use the repository URL from your Git hosting provider.

## 2. Install backend and frontend dependencies separately

LUTech contains two independent npm projects. Each has its own `package.json` and lockfile, and each must be installed from its own folder:

```bash
cd backend
npm install

cd ../frontend
npm install
```

On Windows PowerShell, `cd ../frontend` works the same way. Do not run a single install from the repository root; there is no root `package.json` and no workspace configuration.

## 3. Create environment files

Each app loads its own `.env` file:

```bash
cd backend
cp .env.example .env

cd ../frontend
cp .env.example .env
```

On Windows PowerShell use `Copy-Item .env.example .env` instead of `cp`.

Fill in real values in each `.env`. See [Backend environment setup](BACKEND_ENVIRONMENT.md) and [Frontend environment setup](FRONTEND_ENVIRONMENT.md).

## 4. Connect MongoDB

`backend/config/db.js` reads `MONGO_URI` and connects with a 15-second server selection timeout. Any reachable MongoDB 6.0+ server works. Wallet and checkout tests additionally require a replica set (transactions). See [Troubleshooting](../troubleshooting/TROUBLESHOOTING.md).

## 5. Verify the stack boots

1. Backend: `cd backend`, then `npm run dev` (nodemon) or `npm start` (plain node).
2. Frontend: `cd frontend`, then `npm run dev` (Vite, port 5173).
3. Open the backend health check at `http://localhost:5000/api/health`. It returns the database connection state.
4. Open the frontend at `http://localhost:5173`.

## 6. Seed the first administrator (optional)

After registering and verifying an admin user account, run the bootstrap script once. See [Backend environment setup: admin bootstrap](BACKEND_ENVIRONMENT.md#6-admin-bootstrap) and [Development: scripts](../development/SCRIPTS_AND_TESTS.md#2-backend-scriptsbootstrap).