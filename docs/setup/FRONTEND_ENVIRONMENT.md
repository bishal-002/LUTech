# LUTech — Frontend Environment Setup

How to configure `frontend/.env` from `frontend/.env.example`.

## 1. Create the file

```bash
cd frontend
cp .env.example .env
```

## 2. Variables

| Variable | Required | Purpose | Consumed by |
|----------|----------|---------|-------------|
| `VITE_API_URL` | Yes | Base URL of the backend API including the `/api` prefix, e.g. the shape `http://<host>:<port>/api` | `frontend/src/api/axiosClient.js` (the shared axios instance used by all `src/services/*` modules and several pages/components) |

`VITE_API_URL` is the only `VITE_` variable referenced anywhere in `frontend/src/`. Vite exposes it to client code because of the `VITE_` prefix.

## 3. Notes

1. Restart the Vite dev server after changing `.env`; Vite reads env files at startup.
2. With the defaults, `VITE_API_URL=http://localhost:5000/api` matches the backend's default port.
3. `VITE_API_URL` is embedded in the built bundle, so it is public by design. Do not put secrets in frontend env files.