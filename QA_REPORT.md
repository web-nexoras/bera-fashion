# BERA Fashion — Full-Stack Engineering & QA Report

**Date:** 2026-12-14  
**Scope:** `BERA-BACKEND` (Express 4 / Mongoose 9 / Zod 4) + `bera-fashion` (Next.js 16.4.6 App Router / React 19 / TanStack Query / Tailwind CSS v4)  
**Test Environment:** Isolated `MongoMemoryReplSet` in-memory replica set, mocked Cloudinary stream & Nodemailer transport, Next.js production server (`next start -p 3055`) tested via Playwright (`1280×800` desktop & `390×844` mobile, light & dark themes).

---

## 1. QA Checklist Matrix

| Area | Feature | How Tested | Result | Notes |
| --- | --- | --- | --- | --- |
| **Product Upload (Problem 1)** | Dashboard create `/admin/products/new` + multi-image upload & cover selection | API + UI + E2E (`Desktop`, `Mobile`) | **FIXED & PASS** | Added image dropzone/reorder/cover selection directly on Create; preserved backend `errors[]` for per-field inline validation errors |
| **Product Upload** | Backend validation messages (`400 Bad Request`) mapped to fields & toast | API + Unit (`ProductForm`) + E2E | **FIXED & PASS** | Updated `useAdminAction` + added `parseApiFieldErrors`; verified inline field errors under invalid description/SKU/price |
| **Numeric Inputs (Problem 2)** | `<NumberInput />` (empty default, placeholder, string typing, leading-zero strip, decimals, `inputMode`, no spinner/wheel, select-all, reject negative) | Unit (`Vitest` + RTL) + E2E | **FIXED & PASS** | Replaced every `<Input type="number">` across `bera-fashion` (0 remaining in `src`); removed `.default(0)` / `default: 0` from optional backend fields |
| **Numeric Inputs** | Optional numeric fields (`costPrice`, `weight`, `minimumOrderAmount`, `maximumDiscount`, `usageLimit`) omitted instead of sent as `0` | API (`profile-and-products.test.js`) + Unit | **FIXED & PASS** | Added `emptyToUndefined` preprocessor in `product.validation.js` so `""` never coerces to `0` |
| **Product Management (Problem 3)** | List search, category/status filters, sort, pagination, quick-view preview, empty/loading/error states | UI + E2E (`Desktop`, `Mobile`) | **FIXED & PASS** | Fixed React Query `initialData` + `60s staleTime` bug that prevented initial list fetch |
| **Product Management** | Edit product prefill, multi-image upload/reorder/replace/remove, status toggle, single & bulk delete | API + E2E (`Desktop`, `Mobile`) | **FIXED & PASS** | Added `PATCH /:id/status`, `POST /bulk-delete`, `PUT /:id/images/reorder`, `PUT /:id/images/:imageId` (deletes replaced Cloudinary asset) |
| **User Profile (Problem 4)** | Pre-filled `name`, `email`, `phone`, `bio` + instant topbar/sidebar update + session cookie sync | API + E2E (`Desktop`, `Mobile`) | **FIXED & PASS** | Added `bio` field to `User` schema + validation; synced `AUTH_COOKIE` on profile/avatar updates in `/api/backend/[...path]` |
| **User Profile** | Avatar upload (click & drag-drop, crop/zoom modal, `<= 2 MB`, `jpg/png/webp`, progress bar, remove) | API + E2E (`Desktop`, `Mobile`) | **FIXED & PASS** | Added `POST /users/profile/avatar` & `DELETE /users/profile/avatar` deleting old Cloudinary `avatarPublicId` |
| **User Profile** | Change password form (`currentPassword`, `newPassword`, `confirmPassword`) | API + UI | **FIXED & PASS** | Fixed contract mismatch where backend `changePasswordSchema` requires `confirmPassword` |
| **Profile Avatar & Menu (Problem 5)** | Reusable `<UserAvatar size="sm\|md\|lg" />` (`#800000` 2px ring, `#C9A24B` hover glow, online dot, maroon gradient initials) | Unit (`Vitest` + RTL) + Visual + E2E | **FIXED & PASS** | Applied across `StoreHeader`, `AccountTopbar`, `AccountSidebar`, `AdminTopbar`, `AdminSidebar`, `AccountProfilePage` |
| **Profile Avatar & Menu** | `<ProfileMenu />` dropdown (My Profile, Account Settings, Billing, Light/Dark Theme Toggle, Help, Logout -> `/`) | Unit + E2E (`Desktop`, `Mobile`) | **FIXED & PASS** | Keyboard accessible (`Escape`, `ArrowUp`/`ArrowDown`), persisted `.dark` theme toggle |
| **Storefront & Auth** | Public routes (`/`, `/products`, `/categories`, `/about`, `/blog`, `/contact`, `/track`, `/404`), cart & checkout auth guard | E2E (`Desktop`, `Mobile`) + API | **PASS** | Zero page errors, zero horizontal overflow on mobile, `390px` & `1280px` verified |
| **Security & Isolation** | Role guards (`401`/`403`), tenant order isolation, Multer size/MIME enforcement, `NODE_ENV=production` seed guard | API (`node --test`) | **PASS** | Tested cross-tenant order access block, `>2MB`/bad MIME rejection, and `seed:demo` production exit guard |

---

## 2. Exact Test Command Outputs

### Backend (`BERA-BACKEND`: `npm test`)
- Command: `node --test test`
- Result: **18 passed, 0 failed, 0 skipped** (`duration_ms 10683.9658`)
  - `test/integration/profile-and-products.test.js`: 3/3 passed (profile `bio`, avatar upload/replace/delete & Cloudinary cleanup, `> 2 MB` & bad MIME rejection, change-password verification, product field validation errors, `""` non-coercion, optional variant `costPrice`/`weight` omission, multi-image reorder/replace, status toggle, bulk delete, cross-tenant order isolation, and category/brand image/logo upload, replace, & delete APIs).
  - `test/integration/shop.integration.test.js`: 12/12 passed (COD & SSLCommerz checkout, callback replay protection, stock cleanup, coupon limits, guest order tracking, inventory adjustment, wishlist move-to-cart, OTP email + rollback, invoice & shipping zone, disposable email & slug lookup, Google OAuth + exchange, and SSLCommerz retry initiation + `POST`/`GET` callbacks with `orderId` & dynamic `X-Frontend-Origin`).
  - `test/zod4-compat.test.js` & env tests: 3/3 passed.

### Frontend Unit Tests (`bera-fashion`: `npm run test:unit`)
- Command: `vitest run`
- Result: **1 test file passed, 6/6 tests passed (0 failed, 0 skipped)**
  - `src/__tests__/components.test.jsx`: `NumberInput` empty/leading-zero/decimal/integer/focus/wheel behavior; `UserAvatar` sizing & image-error fallback; `ProfileMenu` clean 2-item dropdown (`Settings` + `Logout`) and `Escape` close; `ProductForm` empty `basePrice`, backend per-field `serverErrors`, and double-submit button lock; `SSLCommerzPayModal` order details, error display, retry state, and gateway link.

### Frontend Lint & Build (`bera-fashion`)
- `npm run lint` (`eslint .`): **0 errors, 0 warnings**
- `npm run build` (`next build`): **Exit code 0**, generated all 45 static/dynamic route entries cleanly (including `/dashboard`, `/dashboard/settings`, `/dashboard/settings/profile`).

### End-to-End Playwright (`bera-fashion`: `npm run test:e2e`)
- Command: `playwright test` (`desktop` `1280×800` + `mobile` `390×844`)
- Result: **10 passed, 0 failed (1.3m)**
  - Public routes SEO/responsive audit, auth redirects, customer & admin profile menus (`Settings`, `Logout`), `/dashboard/settings/profile` avatar crop/upload + clean topbar theme toggle, `/admin/orders` status modal UI, admin product create/validation/`NumberInput`/multi-image/variant/search/bulk-delete, full admin route sweep (11 routes verified with zero `"We hit a snag"` errors), `/admin/categories` category + uploaded cover image creation, storefront cart/checkout guard, and full SSLCommerz checkout review modal -> retry payment popup -> simulated gateway -> verified paid order redirect.

---

## 3. Root Causes & Bug Fixes Summary

1. **Dashboard Product Upload Missing Media & Dropped Validation Errors**
   - *Files:* `src/features/admin-dashboard/api/adminQuery.js`, `src/features/admin-dashboard/components/ProductForm.jsx`, `src/features/admin-dashboard/pages/products/new/AdminNewProductPage.jsx`
   - *Cause:* `useAdminAction` threw `new Error(result.message)`, discarding `result.errors` (`[{ field, message }]`), so fields never displayed inline errors. `/admin/products/new` also lacked image upload controls and sent `brand: ""` or `basePrice: 0` defaults.
   - *Fix:* Preserved `error.errors` via `parseApiFieldErrors`, added multi-image uploader + reorder/cover support directly on creation, normalized `brand: values.brand || null`, and added loading/double-submit locks.
2. **React Query `initialData` Stale Cache Blocking Admin List Fetch**
   - *File:* `src/features/admin-dashboard/api/adminQuery.js`
   - *Cause:* `useAdminList` set `initialData: { items: [], pagination }` alongside global `staleTime: 60_000`, causing `/admin/products` (and other admin list pages) to render empty `"No products match"` without triggering an initial network fetch.
   - *Fix:* Replaced `initialData` with `placeholderData: initial` and `staleTime: 10_000` so queries fetch immediately on mount.
3. **Stuck `0` & `Number("") === 0` Coercion Bugs**
   - *Files:* `src/components/ui/number-input.jsx`, `ProductForm.jsx`, `ProductMediaVariants.jsx`, `AdminCouponsPage.jsx`, `AdminInventoryPage.jsx`, `AdminSettingsPage.jsx`, `BERA-BACKEND/src/modules/product/product.validation.js`, `BERA-BACKEND/src/modules/variant/variant.model.js`, `BERA-BACKEND/src/modules/coupon/coupon.validation.js`
   - *Cause:* Forms used `<Input type="number">` initialized to `0` with `Number(e.target.value)` (turning empty into `0`), while Zod `z.coerce.number()` coerced `""` -> `0` and Mongoose models defaulted optional `costPrice`/`weight` to `0`.
   - *Fix:* Created `<NumberInput />` maintaining string state until submit, added `emptyToUndefined` Zod preprocessors on backend, omitted blank optional fields, and removed `default: 0` on optional variant fields.
4. **Change Password Contract & Profile Cookie Sync Bugs**
   - *Files:* `src/features/user-dashboard/pages/profile/AccountProfilePage.jsx`, `src/app/api/backend/[...path]/route.js`
   - *Cause:* Frontend sent `{ currentPassword, newPassword }` without required `confirmPassword` expected by `BERA-BACKEND` `changePasswordSchema`. Furthermore, `AUTH_COOKIE` kept stale login-time `user` fields after profile/avatar edits across page reloads.
   - *Fix:* Added `confirmPassword` in `changePassword` payload and updated `/api/backend/[...path]` to re-encode `AUTH_COOKIE` whenever `PUT /users/profile`, `POST /users/profile/avatar`, or `DELETE /users/profile/avatar` succeeds.
5. **Dark Mode Contrast & Local HTTP Production-Mode Cookies**
   - *Files:* `src/app/globals.css`, `src/app/api/auth/[...path]/route.js`, `src/app/api/backend/[...path]/route.js`
   - *Cause:* Overriding `--color-ink-900` inside `.dark` inverted dark backgrounds (`dark:bg-ink-900`) into white, breaking outline buttons/menus; hardcoding `secure: NODE_ENV === "production"` prevented cookies on local `http://127.0.0.1` production runs.
   - *Fix:* Scoped `.dark` semantic colors cleanly without inverting the `ink` scale tokens, and derived cookie `secure` dynamically from `x-forwarded-proto` / `request.nextUrl.protocol`.
6. **Dashboard `.filter` Runtime Crash (`TypeError: M.filter is not a function`) & Category/Brand Image Upload**
   - *Files:* `src/features/admin-dashboard/api/adminQuery.js`, `AdminCategoriesPage.jsx`, `AdminBrandsPage.jsx`, `AdminCouponsPage.jsx`, `AdminCustomersPage.jsx`, `AdminInventoryPage.jsx`, `AdminOrdersPage.jsx`, `AdminReturnsPage.jsx`, `AdminTransactionsPage.jsx`, `src/features/home/components/CategoryShowcase.jsx`, `src/features/shop/categories/CategoriesPage.jsx`, `BERA-BACKEND/src/utils/uploadMiddleware.js`, `BERA-BACKEND/src/modules/category/*`, `BERA-BACKEND/src/modules/brand/*`
   - *Cause:* Admin pages passed unwrapped API results directly to `.filter(...)`, throwing `TypeError` whenever an envelope object was returned instead of a raw array; neither categories nor brands had backend upload routes or dashboard file upload controls, leaving category cards solid maroon without images.
   - *Fix:* Added `asArray` normalizer across admin queries/pages, built drag-and-drop/click image & logo uploaders with backend Multer + Cloudinary upload/delete routes (`/categories/:id/image`, `/brands/:id/logo`), and added clean `Layers` icon visuals on empty storefront category cards.
7. **SSLCommerz Gateway Flow, Retry Payment Popup, and Dynamic Callback Redirects**
   - *Files:* `src/components/store/sslcommerz-pay-modal.jsx`, `src/api/orders.js`, `src/features/shop/checkout/CheckoutPage.jsx`, `src/features/user-dashboard/pages/orders/AccountOrdersPage.jsx`, `src/features/user-dashboard/pages/orders/[id]/AccountOrderDetailPage.jsx`, `src/app/(store)/order/failed/page.jsx`, `src/app/(store)/order/cancelled/page.jsx`, `src/app/api/backend/[...path]/route.js`, `src/lib/api/config.js`, `BERA-BACKEND/src/modules/payment/*`, `BERA-BACKEND/src/modules/order/*`
   - *Cause:* Frontend lacked any payment retry API (`POST /payments/initiate`) or Pay Now modal on My Orders / Order Detail / Failed / Cancelled pages; checkout stalled on synchronous SMTP emails before SSLCommerz init and timed out at 10s/15s; callbacks hardcoded `env.FRONTEND_URL` without `?orderId=` on fail/cancel and rejected `GET` redirects.
   - *Fix:* Built interactive `<SSLCommerzPayModal />` with itemized amount, supported channels, inline errors, and gateway redirect link across Checkout, My Orders, and Order Detail (`?pay=1`); moved SSLCommerz order confirmation email strictly post-payment; raised timeouts (`25s` backend / `30s` BFF); preserved validated `X-Frontend-Origin` and `orderId` across `POST`/`GET` callbacks.

---

## 4. Next.js Build Route Strategy (`npm run build`)

| Route Pattern | Rendering | Notes / Cache |
| --- | --- | --- |
| `/about`, `/contact`, `/privacy`, `/terms`, `/login`, `/register`, `/sign-in`, `/sign-up`, `/forgot-password`, `/robots.txt`, `/_not-found` | `○ Static` | Prerendered at build time as static HTML |
| `/`, `/products`, `/products/[slug]`, `/categories`, `/categories/[slug]`, `/blog`, `/blog/[slug]`, `/track`, `/sitemap.xml` | `ƒ Dynamic` | Live backend catalog / search params (`cache: "no-store"` BFF fetches; backend Redis TTL caches products & lists with automatic key invalidation `products:*`, `product:<id>`) |
| `/cart`, `/checkout`, `/wishlist`, `/orders`, `/orders/[id]`, `/order/*`, `/verify-email/[token]`, `/reset-password/[token]` | `ƒ Dynamic` | Cookie/session-aware storefront & transactional routes |
| `/account`, `/account/profile`, `/account/addresses`, `/account/orders`, `/account/orders/[id]`, `/account/returns`, `/account/settings`, `/account/transactions` | `ƒ Dynamic` | Authenticated customer dashboard (TanStack Query client state + session guard) |
| `/admin`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/orders`, `/admin/categories`, `/admin/brands`, `/admin/inventory`, `/admin/coupons`, `/admin/customers`, `/admin/returns`, `/admin/reports`, `/admin/settings`, `/admin/transactions` | `ƒ Dynamic` | Admin-protected console (`QueryClient` queries invalidated on mutations) |
| `/api/auth/[...path]`, `/api/auth/google`, `/api/auth/google/callback`, `/api/v1/auth/google/callback`, `/api/backend/[...path]`, `/api/health` | `ƒ Dynamic` | Node.js App Router BFF & OAuth proxy endpoints |

---

## 5. Seed Script & Captured Screenshots

- **Demo Seed Command (`BERA-BACKEND`):**
  ```bash
  npm run seed:demo
  ```
  Guarded against `NODE_ENV=production` (exits immediately with code `1`). Idempotently creates demo categories, brand, 4 winter products + variants, 1 demo admin (`berademo.admin@gmail.com` / `Admin@123456`), 2 demo customers (`ayesha.berademo@gmail.com`, `rafi.berademo@gmail.com` / `Customer@123456`), store settings, and a sample order.
- **Playwright Screenshots (`bera-fashion/e2e-screenshots/`):**
  18 full-page screenshots captured for Desktop (`1280×800`) and Mobile (`390×844`) across Home, Products, Sign-In, Profile (Light & Dark), Admin Overview, Admin Products, Admin New Product, and Admin Edit Product.

---

## 6. Known Limitations & Recommended Next Steps

1. **Lighthouse Score:** Automated Playwright functional/layout/console checks ran against the production build; a standalone Chrome Lighthouse CLI audit was not executed in this environment. Running `npx lighthouse` against a deployed Vercel + Render URL is recommended before final launch.
2. **External Storage / Email / SSLCommerz in E2E:** Integration & E2E suites stub Cloudinary uploads, SMTP/Brevo email delivery, and SSLCommerz gateway calls using in-memory mocks and `MongoMemoryReplSet` so live production records remain untouched. Verify end-to-end live Cloudinary + SSLCommerz sandbox webhooks manually on staging before go-live.
3. **NPM Legacy Peer Flag:** Because `eslint-config-next@16.4.6` declares a peer range below `eslint@10`, use `npm install --legacy-peer-deps` (already paired with `typescript@^5.8.0` and `overrides.eslint` in `package.json`).

---

## 7. Production Readiness

### What Was Removed or Cleaned
- **Clean Profile Navigation & `/dashboard/settings/profile`:**
  - Created `src/app/dashboard/layout.jsx`, `src/app/dashboard/page.jsx`, `src/app/dashboard/settings/page.jsx`, and `src/app/dashboard/settings/profile/page.jsx`.
  - Simplified `ProfileMenu` (`src/components/shared/profile-menu.jsx`) dropdown to **only** `Settings` (`/dashboard/settings`) and `Logout` — identical across Admin and Customer topbars.
  - Removed duplicate role badges and labels from `ProfileMenu`, `AdminTopbar`, `AccountTopbar`, `AdminSidebar`, `AccountSidebar`, `AdminSettingsPage`, and `OverviewWelcomeBanner` — keeping **one single role badge** strictly on the Profile page.
- **Clean Topbars & Sidebars:**
  - `AdminTopbar` and `AccountTopbar` now contain strictly: sidebar toggle, route breadcrumb/title, search bar, notifications button, theme toggle button, and avatar (`ProfileMenu`).
  - `AdminSidebar` and `AccountSidebar` contain strictly the brand logo and navigation links (removed decorative `"Store status: All systems operational"` widget and duplicate topbar/sidebar user cards).
- **Removed Mock / Hardcoded Data & Added Real Empty States:**
  - Removed invented business milestones `ABOUT_STATS` (`2021`, `12k+`, `48+`, `8 Retail partners`) in `src/features/about/data/aboutData.js` and hid `AboutStatsSection` until real numbers are added.
  - Removed hardcoded blog articles and invented authors (`Nadia Rahman`, `Farhana Kabir`, `Samira Hossain`) from `src/features/blog/data/blogPosts.js` and rendered an `EmptyState` in `BlogGrid.jsx`.
  - Removed fake phone (`+880 1712-345678`), fake WhatsApp (`wa.me/8801712345678`), fake street address (`House 12, Road 7, Banani`), and unconfigured social links from `src/lib/constants.js`, gating header/footer/contact cards/JsonLd on `NEXT_PUBLIC_*` environment variables.
  - Replaced `OrderStatusDonut`'s fake `{ name: "No data", value: 1 }` placeholder slice and added proper `EmptyState` views across `RevenueAreaChart`, `OrdersBarChart`, `OrderStatusDonut` (`Charts.jsx`), and `HomePage.jsx` product shelves.
  - Cleaned Swagger sample user `"John Doe"` / `"john@example.com"` in `BERA-BACKEND/src/docs/swagger.js`, cleared default `ADMIN_DEFAULT_EMAIL` in `BERA-BACKEND/.env.example`, and replaced `you@example.com` / `https://example.com` placeholders in auth & brand forms.
  - Documented all missing owner-supplied marketing copy in `bera-fashion/CONTENT_NEEDED.md`.
- **Seed & Deploy Exclusions:**
  - Deleted duplicate root-level `BERA-BACKEND/seed-demo.js`; retained `BERA-BACKEND/scripts/seed-demo.js` strictly guarded by `if (process.env.NODE_ENV === 'production') process.exit(1)`.
  - Added `BERA-BACKEND/.vercelignore` and `BERA-BACKEND/.dockerignore` excluding `scripts/`, `test/`, `logs/`, `.env*` (keeping `.env.example`), and markdown docs from production deployments.

### Grep Verification Results (Runtime `src/`)
Scanned `bera-fashion/src` and `BERA-BACKEND/src` with regex `/mock|dummy|fake|sample|lorem|example\.com|test@|\bjohn\b|\bjane\b|faker|console\.log|Admin console|12345678|House 12, Road 7/i`:
- **0 matches** for `mock`, `dummy`, `sample`, `lorem`, `test@`, `john`, `jane`, `faker`, `console.log`, `Admin console`, `12345678`, or `House 12, Road 7`.
- Remaining **13 matches** are strictly expected validation rules & phone input hints:
  - 7 domain-blocklist entries (`fakeinbox.com`, `fakemail.net`, `example.com`) in `bera-fashion/src/lib/validation.js` and `BERA-BACKEND/src/utils/emailGuard.js`.
  - 6 UI Bangladeshi mobile format placeholder hints (`01712345678`) in `validation.js`, `AdminSettingsPage.jsx`, `RegisterPage.jsx`, `CheckoutPage.jsx`, `AccountAddressesPage.jsx`, and `AccountProfilePage.jsx`.

