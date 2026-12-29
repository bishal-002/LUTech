# LUTech — Frontend Architecture

Stack: React 19, Vite 8, react-router-dom 7, axios, Tailwind CSS 4 (Vite plugin), Astryx design system (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`).

## 1. Entry and routing

`frontend/index.html` loads `src/main.jsx`, which renders `src/App.jsx` inside `BrowserRouter`. `App.jsx` holds the entire route table inline plus three inline guard components:

| Guard | Behavior |
|-------|----------|
| `CustomerOnlyRoute` | Redirects logged-in sellers to their role destination and admins to `/admin/dashboard` |
| `ProtectedRoute` (component file) | Requires a token; optional `allowedRoles` array |
| `ApprovedSellerRoute` | Seller role + `sellerStatus === "approved"`, else `/seller/pending` |
| `SellerPendingRoute` | Renders the pending/rejected application page for non-approved sellers |
| `AdminRoute` (component file) | Admin role gate; supports `requiredPermission` via `AuthContext.hasPermission` |

Role destination helper: admin -> `/admin/dashboard`, approved seller -> `/seller/home`, everyone else -> `/`.

## 2. Route table (verified from `App.jsx`)

### Public / customer marketplace (under `CustomerOnlyRoute`)

| Path | Page |
|------|------|
| `/` | `Home` |
| `/products` | `Products` |
| `/product/:id`, `/products/:id` | `ProductDetails` |
| `/categories`, `/brands` | `CatalogDirectory` (type category / brand) |
| `/categories/:slug`, `/brands/:slug` | `CatalogBrowse` (type category / brand) |
| `/compatible-products` | `CompatibleProducts` |

### Customer account (`ProtectedRoute allowedRoles={["customer"]}`)

`/cart`, `/account/profile`, `/profile` (legacy alias), `/my-orders`, `/wishlist`, `/become-seller`, `/account/become-seller`, `/account`, `/account/addresses`, `/account/my-gear`, `/checkout`, `/account/orders/:orderId`, `/order-confirmation`, `/account/notifications`, `/account/returns-disputes`, `/account/disputes/new`, `/account/disputes/:disputeId`, `/account/wallet`.

### Authentication (public)

`/login`, `/register`, `/verify-otp`, `/admin/login`, `/admin/2fa`.

### Seller application status

`/seller/pending` (`SellerPendingRoute`), and `/seller/verification-status` under `ProtectedRoute allowedRoles={["customer", "seller"]}`.

### Approved seller workspace (`ProtectedRoute allowedRoles={["seller"]}` + `ApprovedSellerRoute`, wrapped in `SellerLayout`)

`/seller` (index -> `home`), `home`, `dashboard`, `products`, `products/add`, `products/edit/:id`, `orders`, `store-profile`, `payouts`, `disputes`, `reviews`.

### Admin workspace (`AdminRoute`)

`/admin/dashboard`, `/admin/users`, `/admin/seller-applications`, `/admin/product-moderation`, `/admin/catalog`, `/admin/disputes`, `/admin/payouts`, `/admin/settings`, `/admin/team`, `/admin/audit-logs`, `/admin/wallet-deposits`.

### Fallback

`*` -> `NotFound`.

## 3. Data layer

- `src/api/axiosClient.js`: the only axios instance; reads `VITE_API_URL`.
- `src/services/` (9 modules): `adminService`, `authService`, `disputeService`, `orderService`, `productService`, `reviewService`, `sellerService`, `userService`, `walletService`.
- A few pages call `axios`/`axiosClient` directly (`Cart.jsx`, `CustomerAccountDashboard.jsx`, `ProductDetails.jsx`, `BecomeSeller.jsx`), so service coverage is not complete.

## 4. Auth state

`src/context/AuthContext.jsx` holds the logged-in user and a `hasPermission` helper used by `AdminSidebar` and `AdminRoute`. `App.jsx` reads `localStorage` keys `token` and `userInfo` for its inline guards; the role/status fields come from the login response payload.

## 5. Styling

Tailwind CSS 4 via the Vite plugin plus the Astryx component system. Global styles in `src/index.css`, imported by `main.jsx`. `vite.config.js` registers only `react()` and `tailwindcss()` plugins and defines no path aliases.