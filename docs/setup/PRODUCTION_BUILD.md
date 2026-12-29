# LUTech — Production Build Instructions

Build and bundle the frontend for production deployment.

## 1. Frontend production build

```bash
cd frontend
npm install
npm run build        # vite build; output goes to frontend/dist/
```

The build is a static SPA bundle. Serve `frontend/dist/` with any static web server or a frontend hosting platform.

## 2. Local preview of the production bundle

```bash
cd frontend
npm run preview      # vite preview
```

## 3. Backend production run

```bash
cd backend
npm install --omit=dev
npm start            # node server.js
```

## 4. Lint

```bash
cd frontend
npm run lint         # eslint .
```

The backend has no lint script; `backend/package.json` defines only `start` and `dev`.

## 5. Environment files in production

Set real values in `backend/.env` and `frontend/.env`, or in the environment of the process / hosting platform using the same variable names. See [Backend environment setup](BACKEND_ENVIRONMENT.md) and [Frontend environment setup](FRONTEND_ENVIRONMENT.md).

## 6. Notes

1. `VITE_API_URL` is baked into the bundle at build time. Point it at the public API base URL (for example `http://<api-host>:<port>/api` or a reverse-proxied path) before building.
2. Set `CLIENT_URL` in the backend to the exact production frontend origin so CORS credentials work.
3. Never run the bootstrap scripts, migrations, or write-capable probes against production without a verified backup and explicit operational approval (see [Scripts and tests](../development/SCRIPTS_AND_TESTS.md)).