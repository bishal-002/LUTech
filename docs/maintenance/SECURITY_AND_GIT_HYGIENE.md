# LUTech — Security and Git Hygiene

Companion to `REPOSITORY_AUDIT.md` and `FILE_MOVE_DELETE_MAP.md`. Records the security findings from the audit and the safe remediation procedure. It names secrets and configuration keys but intentionally contains no values and no file contents.

---

## 1. Tracked `node_modules` directories

| Finding | Detail |
|---------|--------|
| Files tracked | 2,941 paths under `backend/node_modules/`, verified via `git ls-files \| findstr/c "node_modules"` and grouped as `backend/node_modules = 2941` |
| Why it happens | The last change to the root `.gitignore` commented out every line, including `node_modules/`. Those files were added to the index before the ignore was disabled, so Git keeps tracking them |
| Effect | Large binaries and transpiled dependency files in every clone; `npm install` no longer governs what is actually present; `git status` cannot reflect dependency churn; index is polluted with `package-lock.json` files copied into `node_modules` |

`frontend/node_modules/` is **not** tracked. Git reports it as ignored, along with `frontend/dist/` and `frontend/build-verify.log`.

---

## 2. Tracked `.env` files

| File | Content (names only) | Risk |
|------|----------------------|------|
| `backend/.env` | `PORT`, `MONGO_URI`, `EMAIL_USER`, `EMAIL_PASS`, `JWT_SECRET`, `EMAIL_TEST_RECIPIENT`, `CLIENT_URL`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_2FA_ENCRYPTION_KEY`, `ADMIN_ALLOWED_EMAIL_DOMAINS`, `ADMIN_PASSWORD_MAX_AGE_DAYS`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_MESSAGING_SERVICE_SID`, `KYC_PRIVATE_STORAGE_DIR`, `PAYOUT_ENCRYPTION_KEY`, `WALLET_ENCRYPTION_KEY` | Database credentials, email credentials, JWT signing secret, Twilio credentials, and wallet/payout encryption keys exposed in version control |
| `frontend/.env` | `VITE_API_URL` | Build-time variable; less sensitive, but still not meant for the repository |

Both files are tracked by Git. Any current or former collaborator with access to the repository (or any fork/copy of it) has these values.

---

## 3. Sensitive environment variable names

These names are referenced by application code and must have strong, rotated values. Names are listed in groups by usage.

| Group | Variable names |
|-------|----------------|
| MongoDB | `MONGO_URI` |
| JWT / sessions | `JWT_SECRET` |
| Email (Nodemailer) | `EMAIL_USER`, `EMAIL_PASS` |
| Email testing | `EMAIL_TEST_RECIPIENT` |
| Admin bootstrap | `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_PASSWORD_MAX_AGE_DAYS`, `ADMIN_2FA_ENCRYPTION_KEY` |
| Admin allow-list | `ADMIN_ALLOWED_EMAIL_DOMAINS` |
| CORS / URLs | `CLIENT_URL`, `PUBLIC_API_URL` |
| Twilio SMS | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_MESSAGING_SERVICE_SID` |
| Wallet encryption | `WALLET_ENCRYPTION_KEY` |
| Payout encryption | `PAYOUT_ENCRYPTION_KEY` |
| Storage roots | `PRODUCT_PUBLIC_STORAGE_DIR`, `PRODUCT_PRIVATE_STORAGE_DIR`, `KYC_PRIVATE_STORAGE_DIR`, `WALLET_RECEIPT_STORAGE_DIR` |
| Server | `PORT` |
| Frontend | `VITE_API_URL` |

**Where the values are read in code** (file-level, no values): `config/db.js` (`MONGO_URI`); `controllers/authController.js` and `userController.js` (`JWT_SECRET`, `EMAIL_USER`, `EMAIL_PASS`); `controllers/walletController.js` (`WALLET_ENCRYPTION_KEY`, validated as 64 hex chars); `services/payoutEncryptionService.js` (`PAYOUT_ENCRYPTION_KEY`); `services/adminSecurityService.js` and `utils/sendEmail.js` (`EMAIL_USER`, `EMAIL_PASS`); `services/smsService.js` (Twilio variables); `services/productStorageService.js`, `services/sellerKycStorageService.js`, `services/walletReceiptStorageService.js` (storage roots); `services/adminPolicyService.js` (`ADMIN_ALLOWED_EMAIL_DOMAINS`); `scripts/createAdmin.js` and `scripts/bootstrapSuperAdmin.js` (admin bootstrap variables); `frontend/src/api/axiosClient.js` (`VITE_API_URL`).

---

## 4. Tracked private uploads and user-generated media

### `backend/private_uploads/`

| Tracked path | Content | Risk |
|--------------|---------|------|
| `product-proofs/6b0464a2b26d6706f4af4fe5/017e0638-833e-4bd1-b4d5-40d62fb1349d.jpg` | A user-uploaded product verification proof image | Stored under a private directory name but committed to the repository, making it available to anyone with repo access |

On disk there is also `seller-kyc/6b02902f18dfecb2d70a0e8c/` (empty directory, untracked) and `product-proofs/` directories that are runtime-created.

### `backend/public_uploads/`

11 images under `products/images/` and 1 video under `products/videos/` are tracked. These are product media served publicly, so they are less sensitive than KYC material, but they are 12 binary blobs in Git:

`077bb8f7-4121-438c-878c-26633c59494c.jpg`, `1b1d7f29-fb9e-49ce-a2e8-c5831c920087.jpg`, `295148c8-67ee-4835-b1bb-d774c4cfdcf5.jpg`, `4814ba6f-05ff-407d-9718-3e70e30417db.jpg`, `6112a523-425c-4552-9c5c-bcdb5b7183af.jpg`, `692647e1-867b-432f-9f96-ab9df43ae7ef.jpg`, `741a5d5f-0985-43b9-b2dd-dc003c87956d.jpg`, `b0a072c7-b6a6-4e43-ae41-17116f8ab325.jpg`, `ef6aef35-6da7-4815-84c4-0b1f50a5eedd.jpg`, `f3ffb213-9809-45af-b73b-efcc4423f311.jpg`, `f42fe796-e0c6-4316-802d-ee13c0694d8e.jpg`, `38c74063-07ac-4eda-bf3a-d82c521f73b5.mp4`.

Product and wallet documents in the database reference stored filenames; untracking does not break those references because the files remain on disk and, if the default storage root is used, at the same path.

---

## 5. Current `.gitignore` problems

| File | Problem |
|------|---------|
| Root `.gitignore` | Every line is commented out. No ignore rules are active for the repository. That is how `backend/node_modules`, both `.env` files, and the uploads got in |
| `frontend/.gitignore` | Well-formed Vite list, but scoped to `frontend/` only, so it cannot protect `backend/` |

**Repository-wide consequences**

- No `node_modules/` ignore, so dependencies can be committed again by accident.
- No `.env` ignore, so secrets can be committed again by accident.
- No upload ignore, so user media can be committed again by accident.
- No ignore for `*.log` or diagnostic capture files, so the current `.txt` and `*.log(s)` artifacts appear in `git add` suggestions.

---

## 6. Recommended ignore rules

Proposed content for a restored root `.gitignore`. This is a recommendation, not a change that has been applied.

```gitignore
# Dependencies
node_modules/
**/node_modules/

# Environment
.env
.env.*
!.env.example

# Build output
dist/
build/
dist-ssr/

# Logs and diagnostics
*.log
logs/

# Runtime storage / uploads
backend/private_uploads/
backend/public_uploads/
backend/storage/

# Editor and OS
.vscode/*
!.vscode/extensions.json
.idea/
.DS_Store
*.suo
*.ntvs*
*.njsproj
*.sln
*.sw?
```

Notes:

- The `!.env.example` negation keeps `.env.example` files trackable while `.env.*` is ignored. Both `backend/.env.example` and `frontend/.env.example` are proposed new files.
- Upload dirs: track a `.gitkeep` if the folders must exist in fresh clones, otherwise let the storage services create them at runtime (they already do).
- `*.log` at the root protects files like `frontend/build-verify.log`, which is currently ignored only inside `frontend/`.
- The `.sw?` editor-glob line matches `.sw[a-z]`; adjust if the project uses `.swp`/`.swo` swap files on a particular platform.

---

## 7. Required credential rotation

Untracking `.env` hides the secrets from future clones, but the committed history still contains the old values. All of the following must be rotated/revoked after untracking:

1. MongoDB credentials or connection string (refers to a real `MONGO_URI`). If the Atlas URI embeds a database password, regenerate it.
2. `JWT_SECRET`. Replace and consider issuing new tokens; existing sessions signed with the old secret will stop validating once the app swaps to the new one.
3. Email credentials (`EMAIL_USER`, `EMAIL_PASS`). For Gmail account credentials, revoke the app password and create a new one.
4. `TWILIO_AUTH_TOKEN` and `TWILIO_ACCOUNT_SID`. Rotate in the Twilio console.
5. Admin bootstrap credentials (`ADMIN_PASSWORD`, `ADMIN_2FA_ENCRYPTION_KEY`), and the admin allow-list domains should be reviewed.
6. `WALLET_ENCRYPTION_KEY`.
7. `PAYOUT_ENCRYPTION_KEY`.

**Ordered procedure (recommended)**

1. Untrack `.env` and `node_modules` and uploads (index-only), per section 9.
2. Rotate secrets upstream (Mongo, Twilio, email) on the provider side.
3. Update local `.env` to new values and confirm the app still runs end-to-end.
4. Only then rewrite Git history if the team decides that is acceptable (section 8). History rewrite is destructive and requires coordinated force-push.

---

## 8. Git history exposure risks

Untracking removes files from the current index, but the blobs remain in:

- every commit that added or touched `backend/.env`, `frontend/.env`, the private proof image, and `backend/node_modules/*`;
- any clone, fork, backup, CI cache, or derived branch of this repository.

Actions that **cannot** remove this exposure:

- `git rm --cached` (this only affects the index and future commits);
- deleting files on disk (history is untouched);
- adding new ignore rules (they do not rewrite history).

Options to fully purge history (each is destructive and needs explicit sign-off, none was performed here):

- `git filter-repo --path <path> --invert-paths` (recommended over `filter-branch`);
- `git filter-branch` legacy approach;
- rewriting and force-pushing all branches.

Trade-offs:

- Every contributor must re-clone after the rewrite; their old clones still contain the secrets.
- All open branches, PRs, and Tags must be rebuilt against the rewritten history.
- The repository remote must allow force push and should have branch protection reviewed first.

Because this materially changes shared history, it is listed as a separate decision for the repository owner, not folded into the untracking step.

---

## 9. Safe untracking and cleanup procedure

Order matters. Steps marked `(index)` do not touch working-tree files.

1. Author and apply the root `.gitignore` rules (section 6).
2. Untrack dependencies (index only; disk is untouched):

   ```bash
   git rm -r --cached backend/node_modules
   ```

3. Untrack environment files (index only):

   ```bash
   git rm --cached backend/.env frontend/.env
   ```

4. Untrack the private proof image (index only, do not delete):

   ```bash
   git rm --cached "backend/private_uploads/product-proofs/6b0464a2b26d6706f4af4fe5/017e0638-833e-4bd1-b4d5-40d62fb1349d.jpg"
   ```

5. Decide upload tracking policy before touching `public_uploads` (section 4). If they should be untracked:

   ```bash
   git rm -r --cached backend/public_uploads
   ```

6. Add `.env.example` files (names only) so a fresh clone knows which variables to define. Backend example covers the 20 names in section 3's backend list; frontend example defines `VITE_API_URL`.
7. Verify the index only lists intended removals:

   ```bash
   git status
   ```

   Confirmed-by-design removals: `backend/node_modules/*`, `backend/.env`, `frontend/.env`, and the media files above.
8. Restore the dependency tree to confirm the app can still install from the lockfile:

   ```bash
   cd backend
   npm ci
   ```

9. Confirm the app boots from a clean checkout of the *new* commit (`npm run dev`, `npm start`).
10. Delete the diagnostic artifacts listed in `FILE_MOVE_DELETE_MAP.md` (root `/` text files, backend text files, `scripts/finalSummary.txt`) only after confirming they are not referenced.
11. Commit the changes. Do not commit node_modules, `.env`, or uploads; do not force-push unless the history decision in section 8 has been made.

**Dangerous combination to avoid:** running `git rm` or any cleanup with `-f` against the upload directories before confirming no database record references a moved path. Product and wallet documents reference stored filenames; in the default layout those paths do not change when only the index is touched.

---

## 10. Encryption-key rotation considerations

The backend stores encrypted sensitive values for wallet payout details and disputed refund destinations.

- **Payout details:** `services/payoutEncryptionService.js` reads `PAYOUT_ENCRYPTION_KEY`.
- **Wallet bank accounts / payouts:** `controllers/walletController.js` reads `WALLET_ENCRYPTION_KEY` and validates it as exactly 64 hex characters.

If either key is rotated, previously encrypted records **cannot be decrypted with the new key**. There is no documented rewrap/migration in the repository. Consequences:

- Payout details saved under the old key become unreadable by the process using the new key.
- Refund destinations are decrypted with `services/payoutEncryptionService.js`; a key change without re-encryption breaks those reads.
- Admin 2FA secrets (`ADMIN_2FA_ENCRYPTION_KEY` in admin security configuration) are a separate store; rotating it requires re-enrolling admin authenticator secrets.

Safe rotation procedure (to plan before rotating):

1. Audit live documents: which records hold `payout` details or encrypted refund destinations, and how many.
2. Back up the affected collections.
3. Choose a cutover: either batch-decrypt-and-re-encrypt all records with the new key, or rotate only after emptying/validating the affected records. There is no migration helper in the repository today.
4. Rotate the key in `.env` only after decryption of all needed records with the old key is complete.
5. Verify a payout-details read and a refund-destination read against re-encrypted records.
6. Because there is no rewrap utility, plan a one-off data fix rather than assuming the key change is transparent.

This is the highest-risk operational item in the repository and should be treated as a separate migration with its own verification.

---

## 11. Hygiene checklist for future work

- [ ] Root `.gitignore` restored (section 6).
- [ ] `backend/node_modules` untracked (section 9).
- [ ] Both `.env` files untracked (section 9).
- [ ] `.env.example` files added and committed (names only).
- [ ] Private proof image untracked; `seller-kyc` folders reviewed.
- [ ] `public_uploads` tracking policy decided (track vs. object storage).
- [ ] Credentials rotated after untracking (section 7).
- [ ] Encryption-key rotation planned as its own migration (section 10).
- [ ] Diagnostic artifacts deleted (see `FILE_MOVE_DELETE_MAP.md`).
- [ ] History-rewrite decision made and sign-off recorded if the team purges old commits (section 8).
- [ ] Verify `npm ci` and both apps boot from a clean checkout.

None of these steps was performed during this documentation task.
