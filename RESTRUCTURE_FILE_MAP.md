# RESTRUCTURE_FILE_MAP.md

## 1. Overview
This document maps the current LUTech backend structure and outlines the proposed restructuring plan to improve modularity, maintainability, and scalability.

## 2. Current Architecture
- **backend/config** – Environment and permission configurations.
- **backend/controllers** – Controllers grouped by feature (admin, product, order, seller, etc.).
- **backend/models** – Mongoose schemas for users, products, orders, warranty, etc.
- **backend/routes** – Route definitions for public and admin endpoints.
- **backend/services** – Business logic services (audit, payout, notification, warranty).
- **backend/middleware** – Authentication, authorization, and custom middleware.
- **backend/utils** – Helper utilities (email, validation, date formatting).
- **frontend** – React frontend split into dist, node_modules, public, src directories.

## 4. Proposed Restructure
### 4.1 Backend Reorganization
- **Move admin controllers** into `backend/controllers/admin/` and create corresponding admin services.
- **Consolidate domain services** into dedicated folders:
  - `backend/services/auth/`
  - `backend/services/order/`
  - `backend/services/product/`
  - `backend/services/seller/`
  - `backend/services/warranty/`
- **Introduce shared utilities** under `backend/services/utils/` for common functions (date formatting, email, validation).

### 4.2 Route Consolidation
- **Namespace API versions**: Prefix all routes with `/api/v1/`.
- **Group routes by domain** (e.g., `/api/v1/admin/`, `/api/v1/product/`) instead of feature-based grouping.
- **Introduce versioned admin routes** under `/api/v1/admin/` to separate admin from public endpoints.

### 4.3 Model Refactoring
- **Separate user schema** into `customer` and `seller` sub‑schemas within `backend/models/User.js`.
- **Create dedicated warranty model** (`backend/models/WarrantyReminder.js`) and link to orders.
- **Refactor product schema** to extract variant and compatibility logic into separate files for clarity.

### 4.4 Directory Mapping
| Current Path | Proposed Path | Purpose |
|--------------|---------------|---------|
| `backend/controllers/adminController.js` | `backend/controllers/admin/adminController.js` | Centralize admin-specific controller logic. |
| `backend/controllers/productController.js` | `backend/controllers/product/productController.js` | Keep product logic but reorganize imports. |
| `backend/services/adminService.js` | `backend/services/admin/adminService.js` | Align service naming with domain. |
| `backend/routes/adminRoutes.js` | `backend/routes/admin/adminRoutes.js` | Consolidate admin routes. |
| `backend/models/User.js` | `backend/models/User.js` (refactor internal) | Split user schema into customer/seller sub‑schemas. |
| `backend/models/WarrantyReminder.js` | `backend/models/WarrantyReminder.js` (new) | Store warranty reminder state and expiry logic. |
| `backend/middleware/authMiddleware.js` | `backend/middleware/authMiddleware.js` (unchanged) | Keep existing middleware but improve token handling. |
| `frontend/src/components/admin/` | `frontend/src/components/admin/` (unchanged) | Admin UI remains, but API calls will use new namespaced endpoints. |

### 5. Migration Plan
1. **Create new directories** (`admin`, `product`, `seller`, `warranty`, `utils`) under `backend/services`.
2. **Move files** according to the mapping table, updating import paths.
3. **Refactor User model** to include customer and seller sub‑schemas.
4. **Update route files** to reflect new URL namespaces and import paths.
4. **Adjust middleware** if any user role checks need to be updated for new schema.
5. **Run integration tests** to verify no breaking changes.
6. **Deploy to staging** and monitor logs for errors.

## 6. Risks & Considerations
- **Breaking changes**: Ensure all existing clients are updated to use new API namespaces.
- **Circular dependencies**: Refactor in small, testable increments to avoid import loops.
- **Database migrations**: Warranty reminder model will require a migration script to populate existing data.

## 7. Open Questions
- Confirmation of the exact versioning strategy (`/api/v1/` vs `/v1/`).
- Decision on whether to keep the current `adminLoginAlertMiddleware` or replace it with a more generic auth decorator.
- Validation of the proposed warranty reminder schedule against business requirements.

*Document version: 1.0 – 2025‑01‑15*