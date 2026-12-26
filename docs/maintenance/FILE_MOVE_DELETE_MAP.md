# LUTech — File Move / Delete Map

Companion to `PROPOSED_PROJECT_STRUCTURE.md`. Every action was decided after checking references.

**Actions**

| Action | Meaning |
|--------|---------|
| `KEEP` | Stays exactly where it is. No path change. |
| `MOVE` | Relocate to the stated destination; importers must be updated in the same commit. |
| `RENAME` | Move and/or rename; references must be updated. |
| `DELETE` | Remove from the repository. Only used where references were verified absent. |
| `UNTRACK` | Remove from the Git index only. The file stays on disk and in the working tree. |
| `CREATE` | Add a new file that does not exist in the repository yet. |
| `MANUAL REVIEW` | Uncertain. No action until a human confirms. |

**Untracking vs deleting.** Files marked `UNTRACK` stay on disk and in the working tree; they are removed from the Git index only. This is distinct from `DELETE`, which removes the file. `UNTRACK` is never a substitute for `DELETE`.

---

## 1. Repository root

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `.gitignore` | (unchanged) | `KEEP` + later edit | Repository-level ignore file; currently all rules commented out | Activating rules changes what Git tracks. Coordinate with `SECURITY_AND_GIT_HYGIENE.md` |
| `README.md` | (unchanged) | `KEEP` | Content is unreadable (null bytes / non-UTF-8 encoding) and should be rewritten as separate documentation work | None. No code reads it |
| `.audit_diff.txt` | (removed) | `DELETE` | Diagnostic diff output from an earlier audit session | No imports or script references found |
| `.audit_payout_diff.txt` | (removed) | `DELETE` | Diagnostic diff output from an earlier audit session | No imports or script references found |
| `.build_out.txt` | (removed) | `DELETE` | Captured build output | No imports or script references found |
| `_eslint2.txt` | (removed) | `DELETE` | Captured ESLint run output | No imports or script references found |
| `_eslint3.txt` | (removed) | `DELETE` | Captured ESLint run output | No imports or script references found |
| `_eslint4.txt` | (removed) | `DELETE` | Captured ESLint run output | No imports or script references found |
| `_eslint_out.txt` | (removed) | `DELETE` | Captured ESLint run output | No imports or script references found |
| `.tmp_head_deposits.jsx` | (removed) | `DELETE` | Stale copy of the admin wallet deposits page. Its imports (`../../services/walletService`, `../../components/admin/AdminLayout`) cannot resolve from the repository root, so it is inert | Not referenced by `App.jsx` or any module. Superseded by `frontend/src/pages/admin/AdminWalletDeposits.jsx` |

---

## 2. Backend — entry, manifests, config

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `backend/server.js` | `backend/server.js` | `KEEP` | Application startup entry point. Retained by design | `package.json` scripts `start`/`dev` invoke it. Mounting order of 28 routers is order-sensitive |
| `backend/package.json` | `backend/package.json` | `KEEP` | Dependency and script manifest | `"main": "index.js"` references a file that does not exist. Unused by scripts; fix in a separate manifest change, not here |
| `backend/package-lock.json` | `backend/package-lock.json` | `KEEP` | Locks the dependency tree; important once `node_modules` is untracked | None |
| `backend/.env` | (unchanged path) | `UNTRACK` + `KEEP` locally | Holds live configuration including secrets | Must not be in the index. Provide `backend/.env.example` with names only |
| `.env.example` (does not exist yet) | `backend/.env.example` | `CREATE` | Documents required backend variable names without values | Must contain names only, never values. Backend example covers the 20 names in `SECURITY_AND_GIT_HYGIENE.md` section 3 plus the four admin bootstrap names read by scripts |
| `backend/config/db.js` | `backend/config/db.js` | `KEEP` | MongoDB connection helper | Required by `server.js` and by 9 scripts |
| `backend/config/adminPermissions.js` | `backend/config/adminPermissions.js` | `KEEP` | Default admin permission set | Required by `scripts/bootstrapSuperAdmin.js` |
| `backend/testConnection.js` | `backend/scripts/diagnostics/testConnection.js` | `MOVE` | Standalone DB probe; does not belong in the backend root | Requires `dotenv` and `mongodb`. `mongodb` is currently present only as a transitive dependency of mongoose, so declare it if this script must keep working |

---

## 3. Backend — controllers (33 files)

All controllers use `require("../models/*")`, `require("../services/*")`, and one sibling import (`orderController` -> `./checkoutController`). Sub-folding them changes every importer's relative depth.

**Decision: keep `backend/controllers/` flat.** No domain subfolders are introduced in this restructuring. All 33 files stay at the current depth with their existing names, matching `PROPOSED_PROJECT_STRUCTURE.md`. Domain grouping is conveyed by filename prefixes (`admin*`, `seller*`, `wallet*`, `product*`, `dispute*`, `review*`) and by route mount prefixes.

| Current path pattern | Proposed destination | Action | Reason | Dependencies / Risks |
|----------------------|----------------------|--------|--------|----------------------|
| `backend/controllers/*.js` (33 files) | `backend/controllers/` | `KEEP` | Every controller is imported by at least one route or script. No unused controller was found | Flat directory retained; do not sub-fold |
| `backend/controllers/checkoutController.js` | `backend/controllers/` | `KEEP` | Re-exported through `orderController` for export compatibility and imported directly by `scripts/checkoutTests.js`, `scripts/controllerE2E.js`, `scripts/syntaxCheck.js` | `syntaxCheck.js` hard-codes the path string `controllers/checkoutController.js`. Any move breaks that hard-coded list |
| `backend/controllers/walletController.js` | `backend/controllers/` | `KEEP` | Wallet deposits, transactions, and admin approval | Contains inline bank-account encryption using `WALLET_ENCRYPTION_KEY`; distinct from `services/payoutEncryptionService.js`. Possible duplicate crypto logic, flagged for review |

---

## 4. Backend — routes (28 files)

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `backend/routes/*.js` (28 files) | `backend/routes/` | `KEEP` | All 28 are required by `server.js`. None is unused | Flat directory retained. Mount order in `server.js` matters: specific `/api/admin/*` and `/api/seller/*` prefixes are mounted before the general routers |
| `backend/routes/testEmailRoute.js` | `backend/routes/` | `MANUAL REVIEW` | Mounted at `/api/test-email`, admin-protected, reads `EMAIL_TEST_RECIPIENT`. Functional but development-oriented | Required by `server.js`. Removing it means editing `server.js` and deciding whether the endpoint belongs in production |
| `backend/routes/orderRoutes.js` | `backend/routes/` | `KEEP` | Mounted at `/api/seller/orders` | Name suggests seller-only, and it is; do not infer the mount path from the filename |
| `backend/routes/customerOrderRoutes.js` | `backend/routes/` | `KEEP` | Mounted at `/api/orders` | Same naming caution as above |
| `backend/routes/payoutRoutes.js` | `backend/routes/` | `KEEP` | Mounted at `/api/seller/payouts` | Pairs with `adminPayoutRoutes.js` at `/api/admin/payouts` |

---

## 5. Backend — middleware (10 files)

| Current path pattern | Proposed destination | Action | Reason | Dependencies / Risks |
|----------------------|----------------------|--------|--------|----------------------|
| `backend/middleware/*.js` (10 files) | `backend/middleware/` | `KEEP` | All are imported by route modules | Flat directory retained. `adminLoginAlertMiddleware.js` imports `../utils/sendEmail` and `../models/AdminProfile`; sub-folding would break it |

---

## 6. Backend — models (21 files)

| Current path pattern | Proposed destination | Action | Reason | Dependencies / Risks |
|----------------------|----------------------|--------|--------|----------------------|
| `backend/models/*.js` (21 files) | `backend/models/` | `KEEP` | Each is imported by controllers, services, jobs, or scripts | Model names map to collections. Renaming any file risks collection mismatch. No rename proposed |

---

## 7. Backend — services (16 files)

| Current path pattern | Proposed destination | Action | Reason | Dependencies / Risks |
|----------------------|----------------------|--------|--------|----------------------|
| `backend/services/*.js` (16 files) | `backend/services/` | `KEEP` | All are imported by controllers, jobs, or sibling services | `walletReceiptStorageService.js` imports `./productStorageService`. Sibling imports must stay siblings |
| `backend/services/productStorageService.js` | `backend/services/` | `KEEP` | Resolves `public_uploads/products` and `private_uploads/product-proofs` from `__dirname` | Any move changes the resolved default storage path |
| `backend/services/sellerKycStorageService.js` | `backend/services/` | `KEEP` | Resolves `private_uploads` from `__dirname` | Same as above. `KYC_PRIVATE_STORAGE_DIR` is set in the current `.env` |
| `backend/services/walletReceiptStorageService.js` | `backend/services/` | `KEEP` | Resolves `private_uploads/wallet-deposit-receipts` from `__dirname` | Target directory does not exist yet; created at runtime |

---

## 8. Backend — jobs, utils

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `backend/jobs/warrantyReminderJob.js` | `backend/jobs/` | `KEEP` | Scheduler started by `server.js` | Imports `../models/User` and `../utils/sendEmail` |
| `backend/utils/sendEmail.js` | `backend/utils/` | `KEEP` | Shared Nodemailer helper | Imported by `jobs/warrantyReminderJob.js`, `middleware/adminLoginAlertMiddleware.js`, `routes/testEmailRoute.js`, `services/productNotificationService.js` |

---

## 9. Backend — scripts (17 tracked files)

All scripts require `../config/db`, `../models/*`, `../services/*`, or `../controllers/*`. Moving any of them one level deeper requires updating its relative paths.

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `backend/scripts/bootstrapSuperAdmin.js` | `backend/scripts/bootstrap/` | `MOVE` | First-run super admin seeding | Loads dotenv with an explicit path `path.resolve(__dirname, "../.env")`. Moving it one level deeper must become `../../.env`, or the script silently loads no environment |
| `backend/scripts/createAdmin.js` | `backend/scripts/bootstrap/` | `MOVE` | Admin account creation | Uses plain `require("dotenv").config()`, which resolves from `process.cwd()`. Must be run from `backend/` regardless of its new location |
| `backend/scripts/migrateAdminFullName.js` | `backend/scripts/migrations/` | `MOVE` | Data migration | Relative requires need one more `../`. Hard-coded DNS resolver config travels with it |
| `backend/scripts/migrateAdminIntegrations.js` | `backend/scripts/migrations/` | `MOVE` | Data migration | Same depth adjustment |
| `backend/scripts/migratePayoutDetails.js` | `backend/scripts/migrations/` | `MOVE` | Data migration | Same depth adjustment |
| `backend/scripts/createDisputeRefundIndexes.js` | `backend/scripts/migrations/` | `MOVE` | Schema index creation | Same depth adjustment |
| `backend/scripts/createReviewIndexes.js` | `backend/scripts/migrations/` | `MOVE` | Schema index creation | Same depth adjustment |
| `backend/scripts/createWalletPurchaseIndex.js` | `backend/scripts/migrations/` | `MOVE` | Schema index creation | Also hard-coded by path string inside `syntaxCheck.js` |
| `backend/scripts/createWalletRefundIndex.js` | `backend/scripts/migrations/` | `MOVE` | Schema index creation | Same depth adjustment |
| `backend/scripts/mongoCheck.js` | `backend/scripts/diagnostics/` | `MOVE` | Read-only connection/capability probe | Same depth adjustment |
| `backend/scripts/driverProbe.js` | `backend/scripts/diagnostics/` | `MOVE` | Read-only probe | Same depth adjustment |
| `backend/scripts/returnShape.js` | `backend/scripts/diagnostics/` | `MOVE` | Read-only shape inspector | Same depth adjustment |
| `backend/scripts/syntaxCheck.js` | `backend/scripts/diagnostics/` | `MOVE` + `MANUAL REVIEW` | Read-only module resolution check | Hard-codes `controllers/checkoutController.js`, `models/WalletTransaction.js`, `scripts/createWalletPurchaseIndex.js`, resolved against `path.join(__dirname, "..")`. Moving it and the referenced migration both break these strings; update all three paths in the same commit |
| `backend/scripts/checkoutTests.js` | `backend/tests/unit/checkout.test.js` | `RENAME` | Executable test, not an operational script | Imports `../controllers/checkoutController`; needs `../../controllers/...` after the move. No test runner is configured |
| `backend/scripts/checkoutControllerIntegrationTests.js` | `backend/tests/integration/checkoutController.integration.test.js` | `RENAME` | Executable integration test | Same depth adjustment. No test runner is configured |
| `backend/scripts/controllerE2E.js` | `backend/tests/e2e/controller.e2e.test.js` | `RENAME` | Executable end-to-end controller test | Same depth adjustment. No test runner is configured |
| `backend/scripts/finalSummary.txt` | (removed) | `DELETE` | Captured run summary | No imports or script references found |

---

## 10. Backend — diagnostic text files

None of these are required by any module, script, or build step. They are captured program output.

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `backend/driver_probe.txt` | (removed) | `DELETE` | Output of `scripts/driverProbe.js` | No references found |
| `backend/e2e.txt` | (removed) | `DELETE` | Captured E2E run output | No references found |
| `backend/index_result.txt` | (removed) | `DELETE` | Captured run output | No references found |
| `backend/mongo_check.txt` | (removed) | `DELETE` | Output of `scripts/mongoCheck.js` | No references found |
| `backend/syntax.txt` | (removed) | `DELETE` | Output of `scripts/syntaxCheck.js` | No references found |
| `backend/test_results.txt` | (removed) | `DELETE` | Captured test output | No references found |

---

## 11. Backend — dependencies and uploads

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `backend/node_modules/` (2,941 tracked files) | (unchanged path) | `UNTRACK` | Installed dependencies do not belong in version control | Remove from the index only, never from disk: `git rm -r --cached backend/node_modules`. Restore locally with `npm ci`. History still contains these blobs; see `SECURITY_AND_GIT_HYGIENE.md` |
| `backend/private_uploads/` | `backend/private_uploads/` | `KEEP` (directory); its one tracked file is `UNTRACK` below | Runtime storage for seller KYC and product proofs. Not moved in this phase | Storage roots are `__dirname`-relative with env overrides. Moving requires code edits plus relocating existing files. Currently 1 tracked image under `product-proofs/` |
| `backend/private_uploads/product-proofs/6b0464a2b26d6706f4af4fe5/017e0638-833e-4bd1-b4d5-40d62fb1349d.jpg` | (unchanged path) | `UNTRACK` | User-uploaded verification proof in a private directory | Untrack from the index; keep on disk. Do not delete, it may be referenced by a product record |
| `backend/private_uploads/seller-kyc/6b02902f18dfecb2d70a0e8c/` | (unchanged path) | `MANUAL REVIEW` | Empty directory, untracked | Runtime-created per-seller folder, or leftover. Confirm before any cleanup |
| `backend/public_uploads/products/images/` (11 tracked files) | `backend/public_uploads/products/images/` | `KEEP` (location); tracking policy is `MANUAL REVIEW` | Product images served publicly. Not moved | May be referenced by Product documents in the database. Untracking does not delete them, but a fresh clone would lose them, so decide deliberately: track, or use object storage |
| `backend/public_uploads/products/videos/38c74063-07ac-4eda-bf3a-d82c521f73b5.mp4` | (unchanged path) | `KEEP` (location); tracking policy is `MANUAL REVIEW` | Product video | Large binary in Git. Same tracking decision as images |

---

## 12. Frontend — root and config

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `frontend/package.json` | `frontend/package.json` | `KEEP` | Scripts and dependency manifest | `dev`, `build`, `lint`, `preview` must keep working |
| `frontend/package-lock.json` | `frontend/package-lock.json` | `KEEP` | Locked dependency tree | None |
| `frontend/vite.config.js` | `frontend/vite.config.js` | `KEEP` | React and Tailwind Vite plugins | No path aliases defined; adding one later would allow import cleanup |
| `frontend/eslint.config.js` | `frontend/eslint.config.js` | `KEEP` | ESLint flat config | `npm run lint` depends on it |
| `frontend/index.html` | `frontend/index.html` | `KEEP` | Vite SPA shell | References `/src/main.jsx` |
| `frontend/.env` | (unchanged path) | `UNTRACK` + `KEEP` locally | Holds `VITE_API_URL` | Untrack; provide `frontend/.env.example` |
| `.env.example` (does not exist yet) | `frontend/.env.example` | `CREATE` | Documents `VITE_API_URL` without a value | Names only |
| `frontend/.gitignore` | `frontend/.gitignore` | `KEEP` | Already covers `node_modules`, `dist`, logs, editor folders | Superseded in effect by a working root `.gitignore`; keeping both is harmless |
| `frontend/README.md` | `frontend/README.md` | `KEEP` | Vite starter README | Consider replacing with project-specific notes later |
| `frontend/astryx-component-audit.txt` | (unchanged path) | `MANUAL REVIEW` | Text artifact, possibly regenerable Astryx CLI output | No references found in code or config. Confirm it is regenerable before deleting |
| `frontend/build-verify.log` | (unchanged path) | `KEEP` (already ignored) | Ignored by `frontend/.gitignore` | Confirmed as one of the three Git-ignored paths |
| `frontend/public/favicon.svg` | `frontend/public/` | `KEEP` | Static asset | Served as-is |
| `frontend/public/icons.svg` | `frontend/public/` | `KEEP` | Static asset | Served as-is |

---

## 13. Frontend — `src/` entry and infrastructure

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `frontend/src/main.jsx` | `frontend/src/main.jsx` | `KEEP` | React entry, imported by `index.html` | Imports `./index.css` and `./App` |
| `frontend/src/App.jsx` | `frontend/src/App.jsx` | `KEEP` | Entire route table and role guards | 40+ relative page imports and 3 component imports. Any page move breaks it |
| `frontend/src/index.css` | `frontend/src/index.css` | `KEEP` | Global styles imported by `main.jsx` | Moving to `styles/` would require an import change for no functional gain |
| `frontend/src/api/axiosClient.js` | `frontend/src/api/` | `KEEP` | Shared axios instance | Imported by all 9 services plus several pages and components. Reads `VITE_API_URL` |
| `frontend/src/context/AuthContext.jsx` | `frontend/src/context/` | `KEEP` | Auth state and `hasPermission` helper | Imported by `App.jsx`, `AdminRoute.jsx`, `AdminSidebar.jsx`, auth pages, admin pages. Do not rename the folder |
| `frontend/src/routes/` | (unchanged) | `MANUAL REVIEW` | Empty directory, untracked, no effect on the build | Either delete the empty folder or reserve it for splitting the route table out of `App.jsx`. No files to move |

---

## 14. Frontend — services (9 files)

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `frontend/src/services/*.js` (9 files) | `frontend/src/services/` | `KEEP` | Domain service layer over `axiosClient` | Imported by pages and components via `../../services/X`. No moves |

---

## 15. Frontend — components (17 files)

Shared components were checked for actual importers before deciding.

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `frontend/src/components/Navbar.jsx` | `frontend/src/components/` | `KEEP` | Verified imported by public and customer pages | Widely imported; moving to a `common/` folder would require rewriting every import |
| `frontend/src/components/Footer.jsx` | `frontend/src/components/` | `KEEP` | Verified imported by public and customer pages | Same as above |
| `frontend/src/components/Loader.jsx` | `frontend/src/components/` | `KEEP` | Verified imported by several pages | Same as above |
| `frontend/src/components/ProductCard.jsx` | `frontend/src/components/` | `KEEP` | Verified imported by `Home.jsx`, `Products.jsx`, `CompatibleProducts.jsx` | Same as above |
| `frontend/src/components/AuthLayout.jsx` | `frontend/src/components/` | `KEEP` | Verified imported by `Login.jsx`, `Register.jsx`, `VerifyOTP.jsx` | Same as above |
| `frontend/src/components/ProtectedRoute.jsx` | `frontend/src/components/` | `KEEP` | Verified imported by `App.jsx` | Route guard; used in three places in the route table |
| `frontend/src/components/AdminRoute.jsx` | `frontend/src/components/` | `KEEP` | Verified imported by `App.jsx` | Accepts `requiredPermission`; imports `useAuth` |
| `frontend/src/components/SearchBar.jsx` | `frontend/src/components/` | `MANUAL REVIEW` | No importers found in the repository | Self-contained component using `@astryxdesign/core`. Could be planned work. Do not delete without confirmation |
| `frontend/src/components/admin/AdminLayout.jsx` | `frontend/src/components/admin/` | `KEEP` | Imported by admin pages and `.tmp_head_deposits.jsx` (that temp file is being deleted) | Imports `./AdminSidebar` and `./AdminTopbar`; keep the three files together |
| `frontend/src/components/admin/AdminSidebar.jsx` | `frontend/src/components/admin/` | `KEEP` | Imported by `AdminLayout.jsx` | Imports `../../context/AuthContext` |
| `frontend/src/components/admin/AdminTopbar.jsx` | `frontend/src/components/admin/` | `KEEP` | Imported by `AdminLayout.jsx` | Keep with siblings |
| `frontend/src/components/seller/SellerLayout.jsx` | `frontend/src/components/seller/` | `KEEP` | Imported by `App.jsx` route table | Wraps all `/seller/*` routes |
| `frontend/src/components/seller/SellerSidebar.jsx` | `frontend/src/components/seller/` | `KEEP` | Imported by `SellerLayout.jsx` | Keep with siblings |
| `frontend/src/components/seller/SellerTopbar.jsx` | `frontend/src/components/seller/` | `KEEP` | Imported by `SellerLayout.jsx` | Keep with siblings |
| `frontend/src/components/public/HomeCatalogs.jsx` | `frontend/src/components/public/` | `KEEP` | Verified imported by `pages/public/Home.jsx` | Imports `../../services/productService` |
| `frontend/src/components/public/ProductCompatibilityReviews.jsx` | `frontend/src/components/public/` | `KEEP` | Verified imported by `pages/public/ProductDetails.jsx` | Imports `../../api/axiosClient` and `productService` |
| `frontend/src/components/customer/OrderProductReview.jsx` | `frontend/src/components/customer/` | `KEEP` | Verified imported by `pages/customer/CustomerOrderDetails.jsx` | Imports `../../services/reviewService` |

**No component is moved.** All 17 are verified as imported from their current paths, except `SearchBar.jsx`, which is flagged for review rather than moved or deleted.

---

## 16. Frontend — pages (50 files)

All 50 page files stay in their role folders. `App.jsx` imports each one by relative path, so any move requires an `App.jsx` edit.

| Current path pattern | Proposed destination | Action | Reason | Dependencies / Risks |
|----------------------|----------------------|--------|--------|----------------------|
| `frontend/src/pages/public/*.jsx` (12) | `frontend/src/pages/public/` | `KEEP` | Routed pages, grouped by role | `AdminLogin.jsx` and `AdminTwoFactor.jsx` are admin flows but live with public pages because they are unauthenticated routes. Acceptable as-is |
| `frontend/src/pages/customer/*.jsx` (17) | `frontend/src/pages/customer/` | `KEEP` | Routed pages, grouped by role | See `CustomerProfileDetails.jsx` below |
| `frontend/src/pages/seller/*.jsx` (10) | `frontend/src/pages/seller/` | `KEEP` | Routed pages, grouped by role | None |
| `frontend/src/pages/admin/*.jsx` (11) | `frontend/src/pages/admin/` | `KEEP` | Routed pages, grouped by role | None |
| `frontend/src/pages/customer/Profile.jsx` | `frontend/src/pages/customer/` | `KEEP` | Thin wrapper rendering `CustomerProfileDetails` | Routed at both `/account/profile` and `/profile` |
| `frontend/src/pages/customer/CustomerProfileDetails.jsx` | (unchanged) | `MANUAL REVIEW` | A large component stored in a pages folder. Imported only by `Profile.jsx` as `./CustomerProfileDetails` | Moving it to `components/` is tidier but changes a working import. Low priority, optional |

---

## 17. Frontend — assets (9 files)

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `frontend/src/assets/categories/*.webp` (6) | `frontend/src/assets/categories/` | `KEEP` | Already organized in a subfolder | Imported by catalog pages |
| `frontend/src/assets/hero.png` | (unchanged) | `MANUAL REVIEW` | Banner-like image in the assets root, but no importer was found in the repository | Search returned no reference outside this audit document. Confirm whether it is dead or planned before moving or deleting |
| `frontend/src/assets/hero-banner.png` | `frontend/src/assets/banners/hero-banner.png` | `MOVE` | Banner image sitting in the assets root | Verified imported by `pages/public/Home.jsx` as `../../assets/hero-banner.png`; update to `../../assets/banners/hero-banner.png` |
| `frontend/src/assets/final-shopping-banner.png` | `frontend/src/assets/banners/final-shopping-banner.png` | `MOVE` | Banner image sitting in the assets root | Verified imported by `pages/public/Home.jsx`; update the import path |

These two banner images are the only frontend file moves proposed. `hero.png` stays at the assets root pending manual review.

---

## 18. Documentation

| Current path | Proposed destination | Action | Reason | Dependencies / Risks |
|--------------|----------------------|--------|--------|----------------------|
| `docs/LUTech - API Design Document.md` | `docs/api/LUTech - API Design Document.md` | `MOVE` | Groups API documentation | Content describes an earlier MVP API and is outdated. Filename kept, spaces included, to avoid breaking external references |
| `docs/LUTech - Database Design Document.md` | `docs/database/LUTech - Database Design Document.md` | `MOVE` | Groups database documentation | Content describes 3 collections versus 21 implemented models. Outdated |
| `docs/maintenance/REPOSITORY_AUDIT.md` | `docs/maintenance/` | `KEEP` | Created by this audit | No dependencies |
| `docs/maintenance/PROPOSED_PROJECT_STRUCTURE.md` | `docs/maintenance/` | `KEEP` | Created by this audit | No dependencies |
| `docs/maintenance/FILE_MOVE_DELETE_MAP.md` | `docs/maintenance/` | `KEEP` | This document | No dependencies |
| `docs/maintenance/SECURITY_AND_GIT_HYGIENE.md` | `docs/maintenance/` | `KEEP` | Created by this audit | No dependencies |

---

## 19. Action summary

Every tracked file is assigned to exactly one bucket. The tracked total is 3,211 (3,207 at audit time plus the 4 maintenance documents committed under `docs/maintenance/`). `CREATE` is listed separately because new files are not part of the tracked-file total.

| Action | Tracked files | Where |
|--------|---------------|-------|
| `KEEP` | 214 | Remainder after every other bucket. Composition below |
| `UNTRACK` | 2,944 | 2,941 `backend/node_modules/*` + `backend/.env` + `frontend/.env` + 1 private proof image |
| `MOVE` | 18 | 14 backend files + 2 banner images + 2 docs |
| `RENAME` | 3 | `checkoutTests.js`, `checkoutControllerIntegrationTests.js`, `controllerE2E.js` |
| `DELETE` | 15 | 8 root artifacts + 6 `backend/*.txt` + `backend/scripts/finalSummary.txt` |
| `MANUAL REVIEW` | 17 | 5 single-file items + 12 `public_uploads` files under tracking-policy review |
| **Total** | **3,211** | 214 + 2,944 + 18 + 3 + 15 + 17 |
| `CREATE` | 2 new files | `backend/.env.example`, `frontend/.env.example`, excluded from the total |

### Composition of each bucket

| Bucket | Files |
|--------|-------|
| `KEEP` (214) | backend: 33 controllers + 27 routes (`testEmailRoute.js` excluded, it is `MANUAL REVIEW`) + 21 models + 16 services + 10 middleware + 2 config + 1 job + 1 util + `server.js` + 2 manifests = 114. Root: `.gitignore`, `README.md` = 2. Frontend root and `public/`: `.gitignore`, `README.md`, `eslint.config.js`, `index.html`, `package.json`, `package-lock.json`, `vite.config.js`, `public/favicon.svg`, `public/icons.svg` = 9. Frontend `src/` (90 tracked minus 5 not kept): `App.jsx`, `main.jsx`, `index.css`, `api/axiosClient.js`, 6 `assets/categories/*.webp`, 16 components, `context/AuthContext.jsx`, 49 pages, 9 services = 85. Docs kept: the 4 `docs/maintenance/*.md` = 4. Total 114 + 2 + 9 + 85 + 4 = 214 |
| `MOVE` (18) | 2 `scripts/bootstrap/` + 7 `scripts/migrations/` + 4 `scripts/diagnostics/` + `testConnection.js` = 14 backend; 2 banner images; 2 docs. `scripts/syntaxCheck.js` is inside this bucket: it is a `MOVE` with a manual-review caveat about its hard-coded path strings |
| `RENAME` (3) | `scripts/checkoutTests.js`, `scripts/checkoutControllerIntegrationTests.js`, `scripts/controllerE2E.js` |
| `DELETE` (15) | 8 root artifacts (`.audit_diff.txt`, `.audit_payout_diff.txt`, `.build_out.txt`, `_eslint2.txt`, `_eslint3.txt`, `_eslint4.txt`, `_eslint_out.txt`, `.tmp_head_deposits.jsx`), 6 `backend/*.txt`, `backend/scripts/finalSummary.txt` |
| `MANUAL REVIEW` (17 tracked) | 5 single files: `backend/routes/testEmailRoute.js`, `frontend/astryx-component-audit.txt`, `frontend/src/components/SearchBar.jsx`, `frontend/src/pages/customer/CustomerProfileDetails.jsx`, `frontend/src/assets/hero.png`; plus 11 `backend/public_uploads/products/images/*.jpg` and 1 `backend/public_uploads/products/videos/*.mp4` under tracking-policy review |
| `UNTRACK` (2,944) | 2,941 `backend/node_modules/*`, `backend/.env`, `frontend/.env`, `backend/private_uploads/product-proofs/.../...jpg` |

### Non-tracked rows excluded from the totals

These table rows describe directories, policies, or not-yet-existing files. They are not added to any count above:

| Row | Why excluded |
|-----|--------------|
| `backend/private_uploads/seller-kyc/6b02902f18dfecb2d70a0e8c/` | Empty directory on disk, not tracked |
| `frontend/src/routes/` | Empty directory on disk, not tracked |
| `backend/private_uploads/` (directory row) | Policy row; its one tracked file is counted under `UNTRACK` |
| `backend/public_uploads/products/images/`, `.../videos/` (directory rows) | Location rows; their 12 tracked files are counted under `MANUAL REVIEW` |
| `backend/.env.example`, `frontend/.env.example` | `CREATE`, not part of the tracked total |

### Reconciliation check

| Bucket | Count |
|--------|-------|
| `KEEP` | 214 |
| `UNTRACK` | 2,944 |
| `MOVE` | 18 |
| `RENAME` | 3 |
| `DELETE` | 15 |
| `MANUAL REVIEW` | 17 |
| **Sum** | **3,211** |
| Verified total tracked files | 3,211 (matches `REPOSITORY_AUDIT.md` section 1) |
| Difference | 0 |

---

## 20. Move ordering rules

1. **Never move a directory alone.** Relative `require()`/`import` paths are depth-sensitive. Move a whole layer, then fix importers, in one commit.
2. **Fix `bootstrapSuperAdmin.js` explicitly.** It is the only script that loads dotenv from a hard-coded relative path.
3. **Fix `syntaxCheck.js` path strings.** It hard-codes three file paths relative to `backend/`.
4. **Do not move upload directories in this phase.** Map and migrate them separately.
5. **Do not rename models.** Filenames correspond to collections.
6. **Verify after each batch.** `npm start` for the backend and `npm run build` plus `npm run lint` for the frontend.
