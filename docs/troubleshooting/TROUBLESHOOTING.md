# LUTech — Troubleshooting

## 1. MongoDB connection problems

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `MongoServerSelectionTimeoutError` or `MONGO_URI is missing from the environment variables` | Missing or incorrect `MONGO_URI` in `backend/.env`; wrong host/port/credentials; network unreachable | Verify `MONGO_URI` starts with `mongodb+srv://` or `mongodb://`; test connectivity with `mongosh` or `mongod` |
| `ServerSelectionTimeoutMS expired` | Atlas cluster paused; firewall blocks; wrong IP allowlist; DNS resolution failure (server.js hard-codes 8.8.8.8 / 8.8.4.4) | Ensure the cluster is running; check firewall rules; if using Atlas, add the connecting IP to the Atlas network access list |
| `E11000 duplicate key error` | Inserting a document with a duplicate `email` (unique on User) or duplicate `referenceId` in WalletTransaction/Refund | Ensure the unique value does not already exist; use a different email or reference ID |
| `MongooseConnectionError: connect ECONNREFUSED` | MongoDB server not running locally; wrong port; Atlas cluster not reachable | Start local `mongod` or check Atlas connectivity |

## 2. Environment configuration

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `JWT_SECRET is not configured` at startup | `JWT_SECRET` missing from `backend/.env` | Add `JWT_SECRET=<32+-+hex+chars>` to `backend/.env` |
| `EMAIL_USER` / `EMAIL_PASS` not configured | Missing email credentials in `backend/.env` | Add from your Gmail app password |
| 401 on all protected routes after login | JWT_SECRET mismatch or token corrupted | Regenerate JWT_SECRET and re-login; ensure token matches `jwt.verify` with the same secret |
| CORS error: credentials missing | `CLIENT_URL` unset or mismatched with frontend origin | Set `CLIENT_URL` to the exact frontend origin in `backend/.env` |

## 3. Upload permissions

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Multer 413 (request entity too large) | File exceeds size limit (image: 8 MB, video: 50 MB, KYC: 5 MB, receipt: 10 MB) | Reduce file size; increase limits in `backend/config/` if needed (not recommended without disk planning) |
| Multer 415 (unsupported file type) | Wrong MIME type or actual buffer content mismatch | Ensure file is JPEG/PNG/WebP/MP4/WebM; actual content is checked with magic bytes |
| Upload succeeds but file not found on disk | Storage root env variable not set; directory creation issue | Verify `PRODUCT_PUBLIC_STORAGE_DIR`, `KYC_PRIVATE_STORAGE_DIR`, or `WALLET_RECEIPT_STORAGE_DIR` in `.env`; directories are created at runtime |

## 4. Frontend/backend connectivity

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `AxiosError: Request failed with status 500` on API calls | `VITE_API_URL` points to wrong host/port; CORS blocking; backend not running | Verify `VITE_API_URL` in `frontend/.env` matches running backend; ensure backend `npm run dev` is active; check `CLIENT_URL` in `backend/.env` |
| `401 Unauthorized` on protected frontend routes | JWT token expired or not sent; token stored in localStorage lost after refresh | Re-login; ensure `localStorage.setItem("token", ...)` persists; note: sessions last 1 day (`expiresIn: "1d"`) |
| Page loads but assets missing | `base` or `publicPath` misconfigured in Vite config | `vite.config.js` registers only `react()` and `tailwindcss()`; no path aliases; relative imports are used throughout |

## 5. Common build issues

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `vite build` fails with ESM/CJS mismatch | Backend/frontend type conflict; running lint on code that uses `require()` in ESM context | Keep `backend/package.json` with `"type": "commonjs"` and `frontend/package.json` with `"type": "module"` untouched |
| `eslint .` reports `require is not defined` in frontend | Frontend `.eslint.config.js` configured for ESM; using `require()` in frontend code | Move `require()` usage to backend or use Babel/ESM transpilation; currently frontend code should use `import` only |
| `npm run build` outputs empty `dist/` | Missing `VITE_API_URL` env variable | Set `VITE_API_URL` in `frontend/.env` before building |

## 6. Encryption key warnings

| Symptom | Cause | Fix |
|---------|-------|-----|
| Wallet bank accounts become unreadable after key change | `WALLET_ENCRYPTION_KEY` rotated without re-encryption migration | Do not rotate without verified backup + tested re-encryption script |
| Payout/refund records become unreadable after key change | `PAYOUT_ENCRYPTION_KEY` rotated without re-encryption migration | Do not rotate without verified backup + tested re-encryption script |
| Admin 2FA secrets become unreadable after key change | `ADMIN_2FA_ENCRYPTION_KEY` rotated without re-encryption migration | Do not rotate without verified backup + tested re-encryption script |
| Encrypted records lost after key change | The repository has no re-encryption utility | Any key change requires verified backup, tested migration, and rollback plan (see SECURITY_AND_GIT_HYGIENE.md §10) |