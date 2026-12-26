# LUTech — Proposed Project Structure

Companion to `REPOSITORY_AUDIT.md`. This is a target-state design only; no files were moved or renamed to produce it.

---

## 1. Design constraints applied

1. `backend/server.js` stays the startup entry point and is **not** renamed to `src/index.js`. `package.json` scripts (`node server.js`, `nodemon server.js`) are unchanged.
2. A future `backend/src/app.js` may hold Express setup extracted from `server.js` if that split proves useful. This is optional and deferred; `server.js` already exports `app`, which supports the split later without changing startup.
3. All existing API endpoints, route mounting order, and runtime behavior are preserved. No URL, controller export, or model name changes.
4. Upload directories are **not** moved in this phase. Storage roots are environment-overridable (`PRODUCT_PUBLIC_STORAGE_DIR`, `PRODUCT_PRIVATE_STORAGE_DIR`, `KYC_PRIVATE_STORAGE_DIR`, `WALLET_RECEIPT_STORAGE_DIR`), so relocation can be done with configuration plus code changes after every path is mapped.
5. Frontend pages remain grouped by role: `public`, `customer`, `seller`, `admin`.
6. Shared frontend components move only after verified usage. Verified-imported components keep their current location; unverified ones are left in place and flagged.
7. `package.json` and both lockfiles are kept as-is.
8. Every move below is a whole-layer batch, because the codebase uses only relative `require()`/`import` paths with no aliases.
9. `backend/controllers/`, `backend/routes/`, and `backend/middleware/` stay **flat**. No domain subfolders are introduced during this restructuring. Existing filenames and relative import relationships are preserved.

---

## 2. Proposed root structure

```
LUTech/
├── .gitignore                  active rules (repo-wide)
├── README.md                   rewritten in UTF-8
├── backend/
├── frontend/
└── docs/
    ├── api/
    ├── database/
    └── maintenance/
```

Only three top-level folders remain. Root-level diagnostic files are removed; there is no need for a root `scripts/` folder because backend tooling already lives under `backend/scripts/`. Environment templates live next to each app (`backend/.env.example`, `frontend/.env.example`), not at the repository root, because each app loads its own `.env`.

---

## 3. Proposed backend structure

```
backend/
├── server.js                    KEEP as startup entry (unchanged name)
├── package.json                 KEEP
├── package-lock.json            KEEP
├── .env                         local only, gitignored
├── .env.example                 NEW: documented names, no values
├── node_modules/                untracked, gitignored
│
├── config/
│   ├── db.js                    MongoDB connection
│   └── adminPermissions.js      default admin permission set
│
├── controllers/                 33 files, flat, names unchanged
│
├── middleware/                  10 files, flat, names unchanged
│
├── models/                      21 Mongoose schemas, names unchanged
│
├── routes/                      28 route modules, flat, names unchanged
│
├── services/                    16 files, names unchanged
│
├── jobs/
│   └── warrantyReminderJob.js
│
├── utils/
│   └── sendEmail.js
│
├── scripts/
│   ├── bootstrap/               bootstrapSuperAdmin.js, createAdmin.js
│   ├── migrations/              migrateAdminFullName.js, migrateAdminIntegrations.js,
│   │                            migratePayoutDetails.js, createDisputeRefundIndexes.js,
│   │                            createReviewIndexes.js, createWalletPurchaseIndex.js,
│   │                            createWalletRefundIndex.js
│   └── diagnostics/             mongoCheck.js, driverProbe.js, syntaxCheck.js, returnShape.js
│
├── tests/
│   ├── unit/                    checkout.test.js  (from scripts/checkoutTests.js)
│   ├── integration/             checkoutController.integration.test.js
│   └── e2e/                     controller.e2e.test.js
│
├── private_uploads/             KEEP in place (runtime, gitignored)
│   ├── product-proofs/
│   ├── seller-kyc/
│   └── wallet-deposit-receipts/ created at runtime
│
└── public_uploads/              KEEP in place (runtime, gitignored)
    └── products/
        ├── images/
        └── videos/
```

### Notes on the backend layout

- `config/`, `models/`, `services/`, `jobs/`, `utils/` stay at the `backend/` root. This keeps `server.js` requires short (`./config/db`, `./jobs/warrantyReminderJob`) and avoids a second nested `src/` layer that would change every relative path without adding clarity at this project size.
- `controllers/`, `routes/`, and `middleware/` stay flat. Every route module requires `../controllers/...` and `../middleware/...`; controllers use sibling imports such as `orderController` -> `./checkoutController`. Moving files into domain subfolders would change the depth of every one of those requires and break the sibling pair. Filenames are already prefixed by domain (`admin*`, `seller*`, `wallet*`, `product*`), so the flat listing stays readable at 33 / 28 / 10 files.
- Domain grouping remains visible through naming and through the route mount prefixes in `server.js` (`/api/admin/*`, `/api/seller/*`, customer-facing `/api/*`). No folder restructuring is needed to express it.
- Upload directories are deliberately untouched. Their locations are computed with `path.join(__dirname, "..", ...)`, so moving them requires coordinated code edits and a data migration of existing files. Relocation is a separate phase.
- `testConnection.js` moves out of `backend/` root into `scripts/diagnostics/` so the backend root contains only the entry point, manifests, and layer folders.

---

## 4. Proposed frontend structure

```
frontend/
├── index.html                   KEEP
├── package.json                 KEEP
├── package-lock.json            KEEP
├── vite.config.js               KEEP
├── eslint.config.js             KEEP
├── .env                         local only, gitignored
├── .env.example                 NEW
├── README.md                    KEEP
├── public/
│   ├── favicon.svg
│   └── icons.svg
└── src/
    ├── main.jsx                 KEEP
    ├── App.jsx                  KEEP (route table)
    ├── index.css                KEEP at src/ root
    ├── api/
    │   └── axiosClient.js
    ├── assets/
    │   ├── categories/          6 category images
    │   ├── banners/             hero-banner.png, final-shopping-banner.png (moved from assets/ root)
    │   ├── hero.png             stays at assets/ root pending manual review (no importer found)
    │   └── icons/               (future)
    ├── components/
    │   ├── AdminRoute.jsx       KEEP in place (imported by App.jsx)
    │   ├── ProtectedRoute.jsx   KEEP in place (imported by App.jsx)
    │   ├── AuthLayout.jsx       KEEP in place (3 auth pages import it)
    │   ├── Navbar.jsx           KEEP in place (widely imported)
    │   ├── Footer.jsx           KEEP in place (widely imported)
    │   ├── Loader.jsx           KEEP in place (widely imported)
    │   ├── ProductCard.jsx      KEEP in place (imported by 3 pages)
    │   ├── SearchBar.jsx        KEEP in place, flagged for manual review
    │   ├── admin/               AdminLayout, AdminSidebar, AdminTopbar
    │   ├── customer/            OrderProductReview
    │   ├── public/              HomeCatalogs, ProductCompatibilityReviews
    │   └── seller/              SellerLayout, SellerSidebar, SellerTopbar
    ├── context/
    │   └── AuthContext.jsx      KEEP (do not rename folder)
    ├── hooks/                   (future shared hooks; create when first hook exists)
    ├── pages/
    │   ├── public/              12 files
    │   ├── customer/            17 files
    │   ├── seller/              10 files
    │   └── admin/               11 files
    ├── routes/                  empty today; remove or fill later, see below
    └── services/                9 service modules
```

### Notes on the frontend layout

- **No shared-component subfolder is introduced.** `Navbar`, `Footer`, `Loader`, `ProductCard`, `AuthLayout`, `AdminRoute`, `ProtectedRoute` are imported from `../../components/X` by dozens of pages. Moving them into `components/common/` would require rewriting every one of those import statements to gain nothing functionally. They stay put.
- **`context/` is not renamed to `contexts/`.** The rename has no functional benefit and touches `App.jsx`, `AdminRoute.jsx`, `AdminSidebar.jsx`, all admin pages, and auth pages. Not worth the churn.
- **`index.css` stays at `src/` root** because it is imported by `main.jsx` with a single-segment relative path and is the conventional Vite location.
- **`assets/` gains one subfolder** (`banners/`) for the two banner images that are verified imported by `pages/public/Home.jsx` (`hero-banner.png`, `final-shopping-banner.png`). `assets/categories/` is already organized. `hero.png` has no importer in the repository, so it is left at the `assets/` root and flagged for manual review rather than moved. Updating the two `Home.jsx` asset imports is the only frontend code change required by this move.
- **`pages/customer/CustomerProfileDetails.jsx` stays** in the same folder as `Profile.jsx`, which imports it as `./CustomerProfileDetails`. Relocating it into `components/` would be tidier but changes an import that currently works. Optional, low priority.
- **`src/routes/` is empty and untracked.** It has no effect on the build. Either delete the empty folder or reserve it for splitting the route table out of `App.jsx` later. It is not counted as a structural problem.
- **`pages/` keeps the four role folders.** This matches the API's own `/api/admin`, `/api/seller`, and customer-facing split, and mirrors the flat backend layer folders that serve them.

---

## 5. Proposed documentation structure

```
docs/
├── api/
│   └── LUTech - API Design Document.md
├── database/
│   └── LUTech - Database Design Document.md
└── maintenance/
    ├── REPOSITORY_AUDIT.md
    ├── PROPOSED_PROJECT_STRUCTURE.md
    ├── FILE_MOVE_DELETE_MAP.md
    └── SECURITY_AND_GIT_HYGIENE.md
```

Both existing docs are outdated: the API doc describes products/users/cart only, and the DB doc describes 3 collections versus the 21 implemented models. Moving them into `api/` and `database/` is a location change; rewriting their content is separate work. Filenames are kept unchanged (including the spaces) to avoid breaking any external reference.

---

## 6. Architectural decisions and rationale

| Decision | Rationale |
|----------|-----------|
| Keep `backend/server.js` as the entry point, no rename | `package.json` scripts reference it directly. A rename buys nothing and breaks the documented startup command. `module.exports = app` already exists if a future `src/app.js` split is wanted. |
| No `backend/src/` wrapper | Adding one layer would rewrite ~110 relative `require()` paths across controllers, routes, services, models, scripts, and `server.js`. The folders are already layered by concern; a wrapper adds indentation, not clarity. |
| Keep `controllers/`, `routes/`, and `middleware/` flat | They hold 33, 28, and 10 files. Route modules require controllers and middleware at fixed relative depth; controllers contain sibling imports (`./checkoutController`). Subfoldering would break both. Domain prefixes in filenames plus the `/api/admin`, `/api/seller`, `/api/*` mount split already convey grouping. |
| Split `scripts/` into `bootstrap/`, `migrations/`, `diagnostics/` | Bootstrap seeds data, migrations change schema, diagnostics are read-only probes. Mixing them makes it easy to run a destructive script by mistake. |
| Create `backend/tests/` | Three executable test scripts sit in `scripts/` with no `npm test` wiring. Giving tests their own tree makes the missing runner visible instead of hidden. |
| Leave upload directories alone | Roots are resolved from `__dirname` with env overrides. Moving them requires code edits plus relocating existing files. Doing it as a separate, mapped phase is safer. |
| Do not introduce `components/common/` | All target components are already verified as imported from their current paths. Moving them means rewriting dozens of working import statements for cosmetic gain. |
| Keep `context/` singular | Same reasoning: rename cost exceeds benefit. |
| Group frontend pages by role | Already the case and it mirrors the backend's `/api/admin`, `/api/seller`, and customer-facing route split. Consistency is the win. |
| Keep both lockfiles | They make installs reproducible, which matters more once `node_modules` is untracked. |
| Create `.env.example` files (`CREATE`) | Documents required variable names without exposing values. Essential once `.env` files are untracked. |
| Delete root diagnostic files plus backend diagnostic text files | Eight root artifacts (diffs, lint output, a stale component copy), six `backend/*.txt` captures, and `backend/scripts/finalSummary.txt`. None are imported by anything. See `FILE_MOVE_DELETE_MAP.md`. |

---

## 7. What this structure does not change

- No API endpoint, route mount path, or mounting order.
- No controller, model, service, or middleware export name.
- No frontend route path.
- No dependency list, script command, or build configuration.
- No storage directory location.
- No backend directory subfoldering: `controllers/`, `routes/`, and `middleware/` keep their current files at their current depth.

The reorganization is a folder and file-location change only. Any step that would alter runtime behavior is out of scope for this phase.
