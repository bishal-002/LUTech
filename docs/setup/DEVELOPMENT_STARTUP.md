# LUTech — Local Development Startup

How to run both apps locally for development.

## 1. Backend

```bash
cd backend
npm install
npm run dev          # nodemon server.js
```

Or run without auto-reload:

```bash
npm start            # node server.js
```

The backend prints `Server running on port 5000` and `MongoDB Connected Successfully` on startup. It:

1. loads `backend/.env`;
2. forces DNS resolvers to `8.8.8.8` / `8.8.4.4` (hard-coded in `server.js`);
3. connects MongoDB via `config/db.js`;
4. starts the warranty reminder scheduler (`jobs/warrantyReminderJob.js`);
5. mounts the routers on `/api/...`;
6. defines `/` and `/api/health`;
7. registers a JSON 404 handler and a global error handler.

## 2. Frontend

```bash
cd frontend
npm install
npm run dev          # vite
```

Vite serves the app at `http://localhost:5173` with HMR.

## 3. Health check

```bash
curl http://localhost:5000/api/health
```

Returns:

```json
{
  "status": "ok",
  "database": "connected"
}
```

`database` reports `connected` only when `mongoose.connection.readyState === 1`.

## 4. Useful flows to exercise

1. Register a customer at `/register`, verify the email OTP, then log in.
2. Apply to become a seller at `/become-seller`.
3. Approve the seller application and KYC through the admin UI.
4. Create a product as the approved seller, moderate it as an admin, then place an order as the customer.