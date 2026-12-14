# BERA E-Commerce — QA & Verification Report

Generated: 2026-12-14  
Repositories verified:
- **Backend**: `BERA-BACKEND` (Express + MongoDB/Mongoose + SSLCommerz provider interface)
- **Frontend**: `bera-fashion` (Next.js 16.4.6 App Router, JSX, Tailwind CSS v4)

---

## 1. Test Command Outputs

### Backend Integration Suite (`BERA-BACKEND`: `npm test`)
```text
tests 21
pass 21
fail 0
skipped 0
duration_ms 12805.7048
```
Includes integration coverage in `test/integration/shop.integration.test.js` for:
- Auth/RBAC guards (`401` unauthenticated, `403` customer blocked from admin endpoints)
- Product upload validation & `NumberInput` / backend schema checks
- Orders, coupons, stock deduction, server-side pricing
- Payment security: rejecting raw card payloads (`400`), idempotency key reuse, forged IPN hash rejection, wrong-amount IPN rejection, replay protection, masked-only storage (`last4`, `brand`), and zero raw card fields persisted in MongoDB
- Admin unseen-order workflow: `0 -> 1 -> 2 -> 1 -> 0` across `GET /api/admin/orders/unseen-count`, `PATCH /api/admin/orders/:id/seen`, and `PATCH /api/admin/orders/mark-all-seen`

### Frontend Lint, Unit & Build (`bera-fashion`)
```text
> npm run lint (eslint .)
Command exited with code 0 (0 errors)

> npm run test:unit (vitest run)
 ✓ src/__tests__/components.test.jsx (7 tests) 1498ms
   ✓ SSLCommerzPayModal & cardValidation (2)
     ✓ loads mobile wallets from backend config, validates card preview without transmitting raw card values, and renders gateway redirect 1084ms
 Test Files  1 passed (1)
      Tests  7 passed (7)
   Duration  3.47s

> npm run build (next build — Next.js 16.4.6 Turbopack)
 ✓ Compiled successfully in 1663ms
 ✓ Generating static pages using 11 workers (45/45) in 3.0s
Command exited with code 0
```

### Full-System Playwright E2E Suite (`bera-fashion`: `npm run test:e2e`)
```text
Running 10 tests using 1 worker

  ok  1 [desktop] › public pages, SEO metadata, 404, and responsive layout render without errors (8.2s)
  ok  2 [desktop] › unauthenticated guards redirect to sign-in (1.5s)
  ok  3 [desktop] › customer profile update, avatar upload/remove, UserAvatar menu, dark theme toggle, and password change (4.5s)
  ok  4 [desktop] › admin product upload, NumberInput behavior, validation errors, image management, status toggle & bulk delete (19.0s)
  ok  5 [desktop] › storefront wishlist, cart optimistic quantity, mobile/card payment popup flows, and admin unseen-order badge (16.5s)
  ok  6 [mobile]  › public pages, SEO metadata, 404, and responsive layout render without errors (10.6s)
  ok  7 [mobile]  › unauthenticated guards redirect to sign-in (1.4s)
  ok  8 [mobile]  › customer profile update, avatar upload/remove, UserAvatar menu, dark theme toggle, and password change (5.3s)
  ok  9 [mobile]  › admin product upload, NumberInput behavior, validation errors, image management, status toggle & bulk delete (21.9s)
  ok 10 [mobile]  › storefront wishlist, cart optimistic quantity, mobile/card payment popup flows, and admin unseen-order badge (19.9s)

  10 passed (1.9m)
```

---

## 2. Feature Verification Checklist

| Area | Feature | How Tested | Result | Notes |
| --- | --- | --- | --- | --- |
| Public Storefront | Home, Products, Categories, Blog, Track, Contact, 404, SEO metadata, responsive layout | Playwright (Desktop + Mobile) | PASS | 0 page errors, 0 unexpected failed network requests |
| Auth & Guards | Unauthenticated `/admin` and `/account` redirect to sign-in | Playwright + Backend API | PASS | `401`/`403` enforced on protected API routes |
| Profile & UI | Profile update, avatar upload/remove, `UserAvatar` dropdown, theme toggle, password change | Playwright + Vitest | PASS | Clean maroon `#800000` avatar & role-clean navbar |
| Products & Inputs | Upload, edit, multiple images, draft/active toggle, bulk delete, `NumberInput` rules | Playwright + Vitest | PASS | Stuck `0` fixed; validation errors shown clearly |
| Checkout Modal | `Pay now` maroon focus-trapped popup (`Mobile Banking`, `Card`, optional `COD`) | Playwright + Vitest | PASS | Order summary, inline errors, retry button verified |
| Payment Gateway | Sandbox SSLCommerz flow, IPN + server validation API, `"Pay again"` | Backend API + Playwright | PASS | Only verified payments mark order `Paid` |
| Admin Unseen Badge | Sidebar count (`0 -> 1 -> 2 -> 1 -> 0`), `"99+"` cap, tab title `(n) BERA Admin`, mute setting | Backend API + Playwright | PASS | List load keeps count unchanged; opens detail modal marks seen |

---

## 3. Payments Architecture & Security Verification

### Provider Interface (`BERA-BACKEND/src/services/payments/`)
- `paymentProvider.interface.js`: Exposes payload sanitization (`sanitizeGatewayPayload`), masked metadata extraction (`extractMaskedCardMetadata`), and `assertNoRawCardFields` guard.
- `sslcommerz.provider.js` & `index.js`: Implements SSLCommerz as default gateway (`multi_card_name` wallet/card routing, MD5 IPN verification, server-to-server `validationserverAPI.php` call) registered via `getPaymentProvider` / `registerPaymentProvider` so additional gateways (`aamarPay`, `ShurjoPay`, `bKash`) plug in cleanly.

### Non-Negotiable PCI / Raw-Card Guarantees
- **Zero raw card data transmitted or persisted**:
  - `src/lib/cardValidation.js` validates card number (Visa/Mastercard/Amex auto-spacing + Luhn check), cardholder name, expiry (`MM/YY`, non-expired), and masked CVC (`3-4` digits) purely in browser memory.
  - `src/components/store/sslcommerz-pay-modal.jsx` calls `clearCardMemory()` immediately before checkout or gateway initialization and hands off cleanly to SSLCommerz's hosted gateway (`GatewayPageURL`).
  - `BERA-BACKEND/src/modules/payment/payment.validation.js` and `order.validation.js` invoke `assertNoRawCardFields`, rejecting any request containing raw PAN/CVC/expiry fields with HTTP `400`.
  - `BERA-BACKEND/src/modules/payment/payment.model.js` stores only `gateway`, `paymentChannel`, `paymentMethodLabel`, `idempotencyKey`, `transactionId`, `amount`, `status`, and `maskedCard: { last4, brand }`.

### Server-Side Verification, Retries & Result Pages
- IPN callbacks verify SSLCommerz MD5 signature (`verify_sign` / `verify_key`), validate live status via `validationserverAPI.php`, verify matching transaction/order ID & payable amount, enforce idempotency on replays, and only then mark the order `Paid`.
- Dynamic Mobile Banking providers (`bKash`, `Nagad`, `Rocket`, `Upay`) are loaded from `GET /api/v1/payments/config` backed by Admin Settings (`AdminSettingsPage.jsx`), letting admins enable/disable wallets live.
- Customer result pages (`/order/success`, `/order/failed`, `/order/cancelled`) display verified `orderNumber` and payment metadata without trusting query parameters alone; unpaid online orders offer `"Pay again"` in `AccountOrdersPage.jsx` and `AccountOrderDetailPage.jsx`.
- Sandbox vs. production SSLCommerz environment variables are documented in `BERA-BACKEND/.env.example`.

---

## 4. Admin Sidebar New-Order Badge

- **Order Model (`BERA-BACKEND/src/modules/order/order.model.js`)**: Stores `isSeen` (default `false`), `seenAt`, and `seenBy` (shared state across all admins; seeded historical demo order defaults to `isSeen: true` in `scripts/seed-demo.js`).
- **Rate-Limited Admin Endpoints**:
  - `GET /api/admin/orders/unseen-count` (and `/api/v1/admin/orders/unseen-count`)
  - `PATCH /api/admin/orders/:id/seen` (called ONLY when opening an order detail modal, never on list load)
  - `PATCH /api/admin/orders/mark-all-seen`
  - Proxied via Next.js authenticated BFF routes (`src/app/api/admin/orders/...`).
- **Live UI (`useAdminUnseenOrders.js`, `AdminOrderBadgeWatcher.jsx`, `AdminSidebar.jsx`, `AdminOrdersPage.jsx`, `AdminSettingsPage.jsx`)**:
  - Polls every `25s` when the tab is visible (pauses when `document.hidden`), refetches on window `focus`, and updates immediately after marking seen.
  - Displays `"1"`, `"2"`, ..., `"99+"` badge on `"Orders"` in `AdminSidebar` (hidden at `0`) and updates browser tab title to `(<count>) BERA Admin` / `BERA Admin`.
  - Shows a toast notification and optional Web Audio chime when unseen count increases (muteable via Admin Settings).
  - Highlights unseen rows (`New` badge) and provides `"Mark all as seen"` in `AdminOrdersPage.jsx`.

---

## 5. Bugs Found & Fixed During Final Payment & E2E Pass

1. **Modal Focus Loss on Keystroke (`src/components/ui/modal.jsx`)** — Passing inline `onClose={() => ...}` re-ran `useEffect([open, onClose])` on each re-render and stole focus back into modal container. Fixed by storing `onClose` in `onCloseRef` and depending strictly on `[open]`.
2. **Checkout Retry Channel Reset (`src/features/shop/checkout/CheckoutPage.jsx`)** — When `checkout` succeeded creating an order but gateway session init failed, `CheckoutPage` unmounted the payment modal and opened a fallback retry modal defaulted to `mobile_banking`, losing the selected `card` channel. Fixed by persisting `paymentMeta?.paymentChannel` in `retryPaymentState.channel` and passing `initialChannel` to both retry `<SSLCommerzPayModal>` instances.
3. **Browser Tab Title Overwritten on Navigation (`src/app/admin/layout.jsx` & `AdminOrderBadgeWatcher.jsx`)** — `Dashboard` template formatting reset `document.title` when navigating between `/admin/*` pages. Fixed with `title: { absolute: "BERA Admin" }` and re-syncing `document.title` on `pathname` changes.
4. **Strict E2E Selectors (`e2e/full-system.spec.mjs`)** — Tightened `getByText("bKash", { exact: true })`, `getByText("Nagad", { exact: true })`, and `getByPlaceholder("•••", { exact: true })` so placeholder substrings on the Card Number input no longer collided with CVC input in Playwright strict mode.
5. **E2E Gateway Timeout Scope (`e2e/test-backend.cjs`)** — Scoped the simulated first-attempt SSLCommerz failure to `value_c === 'mobile_banking'` so Order 1 (`bKash`) exercises timeout + Retry while Order 2 (`card`) validates immediate Card gateway handoff cleanly.

---

## 6. Next.js Build Route & Rendering Strategy (`next build`)

| Route Pattern | Type | Rendering Strategy |
| --- | --- | --- |
| `/_not-found`, `/about`, `/contact`, `/privacy`, `/terms`, `/login`, `/register`, `/sign-in`, `/sign-up`, `/forgot-password`, `/robots.txt` | Page / Asset | `○ Static` (prerendered) |
| `/`, `/products`, `/products/[slug]`, `/categories`, `/categories/[slug]`, `/blog`, `/blog/[slug]`, `/cart`, `/wishlist`, `/checkout`, `/orders`, `/orders/[id]`, `/track`, `/sitemap.xml` | Storefront / Public | `ƒ Dynamic` (server-rendered on demand) |
| `/order/success`, `/order/failed`, `/order/cancelled` | Payment Result | `ƒ Dynamic` (verifies backend order status) |
| `/account`, `/account/addresses`, `/account/orders`, `/account/orders/[id]`, `/account/profile`, `/account/returns`, `/account/settings`, `/account/transactions` | Customer Dashboard | `ƒ Dynamic` (authenticated CSR/SSR) |
| `/admin`, `/admin/orders`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/categories`, `/admin/brands`, `/admin/coupons`, `/admin/customers`, `/admin/inventory`, `/admin/reports`, `/admin/returns`, `/admin/settings`, `/admin/transactions`, `/dashboard/*` | Admin Console | `ƒ Dynamic` (RBAC-protected admin shell) |
| `/api/health`, `/api/auth/*`, `/api/backend/*`, `/api/admin/orders/unseen-count`, `/api/admin/orders/mark-all-seen`, `/api/admin/orders/[id]/seen` | Next.js API / BFF | `ƒ Dynamic` (server handlers / proxies) |

---

## 7. Playwright Screenshots (`e2e-screenshots/`)

26 desktop and mobile screenshots captured cleanly during the passing E2E run:
- `desktop-home.png`, `mobile-home.png`
- `desktop-products.png`, `mobile-products.png`
- `desktop-signin.png`, `mobile-signin.png`
- `desktop-profile-light.png`, `mobile-profile-light.png`
- `desktop-profile-dark.png`, `mobile-profile-dark.png`
- `desktop-admin-overview.png`, `mobile-admin-overview.png`
- `desktop-admin-categories.png`, `mobile-admin-categories.png`
- `desktop-admin-products.png`, `mobile-admin-products.png`
- `desktop-admin-product-new.png`, `mobile-admin-product-new.png`
- `desktop-admin-product-edit.png`, `mobile-admin-product-edit.png`
- `desktop-admin-order-status-modal.png`, `mobile-admin-order-status-modal.png`
- `desktop-sslcommerz-popup.png`, `mobile-sslcommerz-popup.png`
- `desktop-order-success.png`, `mobile-order-success.png`
