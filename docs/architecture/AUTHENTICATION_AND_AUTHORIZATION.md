# LUTech — Authentication and Authorization

Verified from `middleware/authMiddleware.js`, `middleware/adminPermissionMiddleware.js`, `middleware/customerOnly.js`, `config/adminPermissions.js`, and the auth controllers.

## 1. Token model

1. The API issues JWT Bearer access tokens signed with `JWT_SECRET`.
2. Clients send `Authorization: Bearer <token>`.
3. A separate short-lived challenge token with `purpose: "admin_2fa"` is issued between password and second factor; it is rejected by `protect` as an access token.
4. Tokens carry `userId`/`id`, and for admins an `amr` array (`["otp"]` after second-factor verification) and `iat`.
5. The frontend stores `token` and `userInfo` in `localStorage`.

## 2. `protect` middleware chain

For every protected request:

1. Require a Bearer token (401 otherwise).
2. Require `JWT_SECRET` to be configured (500 otherwise).
3. Verify the JWT; reject 2FA challenge tokens and non-access token types.
4. Load the user; reject unknown users (401), unverified email (403), suspended/deactivated accounts (403), and suspended sellers (403).
5. For admins, additionally require an `AdminProfile` that is `active`; invalidate tokens issued before `security.passwordChangedAt`; force password change when `ADMIN_PASSWORD_MAX_AGE_DAYS` is exceeded (except on the password-change endpoint itself); require the `amr: ["otp"]` marker when 2FA is enabled; and enforce IP whitelist rules for `super_admin` and Finance department profiles.

## 3. Role gates

| Middleware | File | Rule |
|-----------|------|------|
| `adminOnly` | `authMiddleware.js` | `req.user.role === "admin"` |
| `sellerOnly` | `authMiddleware.js` | role `seller`, `sellerStatus === "approved"`, and `verificationStatus === "approved"` |
| `customerOnly` | `middleware/customerOnly.js` (also inline in `reviewRoutes.js` / `walletRoutes.js`) | `req.user.role === "customer"` |
| Admin/seller hybrid | inline in `productRoutes.js` | Admins must hold the permission; non-admins fall through to `sellerOnly` |

## 4. Admin roles and permissions

`config/adminPermissions.js` defines four admin roles and 24 permissions. Default sets:

| Role | Default permissions |
|------|---------------------|
| `super_admin` | all permissions |
| `catalog_moderator` | `approve_products`, `suspend_products`, `manage_brands`, `manage_categories`, `edit_category_schemas`, `view_reviews`, `moderate_reviews` |
| `kyc_verifier` | `view_seller_applications`, `view_seller_kyc`, `approve_sellers`, `reject_sellers`, `assign_seller_tiers`, `verify_genuine_badge` |
| `support_agent` | `view_users`, `view_orders`, `view_reviews`, `manage_disputes`, `resolve_disputes`, `issue_refunds`, `manage_support_tickets` |

`requireAdminPermission(permission)` additionally requires an active `AdminProfile` and rejects 403 when the permission is missing.

### Two-factor-protected permissions

These five permissions are refused with `ADMIN_2FA_REQUIRED` unless the admin has enabled 2FA:

1. `approve_sellers`
2. `process_payouts`
3. `resolve_disputes`
4. `issue_refunds`
5. `manage_wallet_deposits`

## 5. Admin two-factor flow

1. Enrollment: `POST /api/admin/security/2fa/setup` then `POST /api/admin/security/2fa/enable` (authenticator app or email OTP method; the authenticator secret is stored encrypted with `ADMIN_2FA_ENCRYPTION_KEY`).
2. Login: `POST /api/users/login` returns `requiresTwoFactor` with a challenge token for 2FA-enabled admins; `POST /api/users/admin-2fa/verify` exchanges the challenge plus code for an access token whose `amr` contains `otp`.
3. Disable: `POST /api/admin/security/2fa/disable/request` then `POST /api/admin/security/2fa/disable`.
4. Unfamiliar logins (new IP or user agent) trigger an email alert via `middleware/adminLoginAlertMiddleware.js`.

## 6. Other account policies

1. Email verification (`isVerified`) is required before any protected route accepts the account.
2. Admin accounts must use email domains listed in `ADMIN_ALLOWED_EMAIL_DOMAINS` (`services/adminPolicyService.js`); creating admin profiles checks the target email domain via `middleware/validateAdminTargetEmail.js`.
3. `AdminProfile.status` of `suspended` or `revoked` blocks access regardless of role.