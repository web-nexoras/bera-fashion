# BERA E-Commerce — QA & Verification Report

Generated: 2026-12-14  
Repositories verified:
- **Backend**: `BERA-BACKEND` (Express + MongoDB/Mongoose + Brevo HTTP Mailer + Sharp + TOTP)
- **Frontend**: `bera-fashion` (Next.js 16.4.6 App Router, React 19, JavaScript/JSX, Tailwind CSS v4)

---

## 1. Test Command Outputs

### Backend Integration & Unit Suite (`BERA-BACKEND`: `npm test`)
```text
> bera-fashion-backend@1.0.0 test
> node --test test

tests 25
pass 25
fail 0
cancelled 0
skipped 0
duration_ms 19867.401
```
Coverage in `test/integration/shop.integration.test.js` and unit suites includes:
- **Phase 1**: `PAYMENT_SSLCOMMERZ_ENABLED=false` default gate (`404` on `/payments/sslcommerz/*`), daily sequential `BERA-YYMMDD-0001` concurrency via `Counter`, shared Order/Payment state machine, and append-only `AuditLog` immutability.
- **Phase 2**: Owner-only payment settings CRUD, BD mobile & Rocket 11/12-digit validation, non-owner number masking, Owner password re-entry & 5-attempt lockout, 30-min single-use email confirmation keeping old active values live until clicked, `"This wasn't me"` immediate revocation + security lock, QR upload SVG/magic-byte blocking + Sharp re-encoding, Owner RFC 6238 TOTP setup/enable/disable, and inside/outside Dhaka (`80`/`150`) configurable shipping snapshots.
- **Phase 3 & 4**: Server-side price/shipping tamper rejection, checkout idempotency + duplicate open-order deduplication, concurrent last-unit inventory lock (1 winner, 0 negative stock), unique `{ provider, trxId }` constraint, 1-time unverified TrxID correction, Admin verification matrix (`Paid`, `Partial` balance due, `Overpaid` requiring note, `Reject` keeping order open for retry), fulfilment lock on unverified prepaid orders, COD OTP/phone-cap protection & `Delivered` -> `COD Collected`, lazy + `X-Job-Secret` `/api/jobs/expire-orders` idempotent single stock release, customer soft-hide, Admin archive/restore, Owner-only permanent delete blocked on paid/shipped/delivered orders.
- **Phase 5**: Storefront & API analytics tracking (`product_view`, `add_to_cart`, `checkout_start`, `order_complete`, `search`), crawler/bot and staff/admin/owner exclusion, `visitorId` -> `userId` linking on login, abandoned cart detection from `Cart.updatedAt`, `"Viewed but not purchased"` query, per-product stats, daily rollups, 90-day raw event TTL index, and staff/admin-only read access.

### Frontend Lint, Unit & Production Build (`bera-fashion`)
```text
> npm run lint (eslint .)
Command exited with code 0

> npm run test:unit (vitest run)
 ✓ src/__tests__/components.test.jsx (7 tests)
   ✓ ManualPayModal & orderStateMachine (2)
     ✓ loads enabled manual methods dynamically, omits SSLCommerz/card form, validates TrxID & sender, and submits manual payment
 Test Files  1 passed (1)
      Tests  7 passed (7)
   Duration  3.06s

> npm run build (next build — Next.js 16.4.6 Turbopack)
 ✓ Compiled successfully in 7.1s
 ✓ Generating static pages using 11 workers (46/46) in 4.4s
Command exited with code 0
```

### Full-System Playwright E2E Suite (`bera-fashion`: `npm run test:e2e`)
```text
Running 12 tests using 1 worker

  ok  1 [desktop] › public pages, SEO metadata, privacy 90d analytics, disabled SSLCommerz 404, and responsive layout (8.8s)
  ok  2 [desktop] › unauthenticated guards redirect to sign-in (1.4s)
  ok  3 [desktop] › customer profile update, avatar upload/remove, UserAvatar menu, dark theme toggle, and password change (8.9s)
  ok  4 [desktop] › admin product upload, NumberInput behavior, validation errors, image management, analytics card & bulk delete (15.0s)
  ok  5 [desktop] › Owner configures bKash with email confirm, Dhaka vs outside shipping, manual TrxID verify matrix (partial/paid/reject/overpaid), COD Delivered, expiry & Analytics (30.0s)
  ok  6 [desktop] › two browsers racing for the last inventory unit: strictly one succeeds (12.4s)
  ok  7 [mobile]  › public pages, SEO metadata, privacy 90d analytics, disabled SSLCommerz 404, and responsive layout (10.7s)
  ok  8 [mobile]  › unauthenticated guards redirect to sign-in (1.3s)
  ok  9 [mobile]  › customer profile update, avatar upload/remove, UserAvatar menu, dark theme toggle, and password change (9.8s)
  ok 10 [mobile]  › admin product upload, NumberInput behavior, validation errors, image management, analytics card & bulk delete (17.2s)
  ok 11 [mobile]  › Owner configures bKash with email confirm, Dhaka vs outside shipping, manual TrxID verify matrix (partial/paid/reject/overpaid), COD Delivered, expiry & Analytics (36.4s)
  ok 12 [mobile]  › two browsers racing for the last inventory unit: strictly one succeeds (13.3s)

  12 passed (2.9m)
```

---

## 2. Payments and Security Checklist

| Security / Payment Control | Implementation & Scope | How Tested | Result |
| --- | --- | --- | --- |
| No active payment gateway (`SSLCommerz` disabled by default) | Provider isolated under `src/services/payments/sslcommerz/`; gated by `PAYMENT_SSLCOMMERZ_ENABLED=false`; hidden in Checkout UI; `/payments/sslcommerz/*` routes return `404` | Backend API + Playwright | PASS |
| No raw card / PIN / OTP collection or storage | Zero card/SSL forms in UI; Zod `assertNoRawCardFields` rejects PAN/CVC/expiry (`400`); Winston logger recursively redacts secrets/PIN/OTP/card tokens; DB assertions verify absence | Backend API + Vitest + Code Audit | PASS |
| Unseeded Owner payment config | `bKash`, `Nagad`, `Rocket` default empty in DB; unconfigured methods never appear in `GET /api/v1/payments/config` or Checkout popup | Backend API + Playwright | PASS |
| BD wallet number validation & normalization | `01[3-9]XXXXXXXX` for bKash/Nagad; 11-digit or 12-digit for Rocket; digits stored & displayed formatted (`01712-345678`) | Backend API | PASS |
| Owner-only payment writes + masking | Non-owners (`admin`, `staff`) see masked values only (`017****678`) and get `403` on writes; UI hides Owner edit controls from non-owners | Backend API + Playwright | PASS |
| Owner password re-entry + brute-force lock | Every manual payment config change requires verified current Owner password; 5 failed attempts lock settings temporarily | Backend API | PASS |
| Email confirmation + `"This wasn't me"` revocation | Pending values stay inactive for customers until single-use 30-min Brevo email link is clicked; `"This wasn't me"` revokes pending change & locks payment settings; audit log + `"Last changed by X on date"` stored | Backend API + Playwright | PASS |
| Hardened QR & proof image upload | `imageUpload.js` verifies real magic bytes, blocks SVG (even disguised), re-encodes via Sharp (stripping EXIF/scripts), enforces `<= 2 MB`, random filename, safe response headers | Backend API | PASS |
| Owner TOTP 2FA support & banner | RFC 6238 TOTP (`/auth/2fa/*`) with AES-256-GCM secret encryption & QR setup; persistent warning banner shown to Owners without 2FA | Backend API + Playwright | PASS |
| Server-side shipping & price lock | Dhaka (`80`) vs Outside Dhaka (`150`) configurable in Admin Settings; structured Division/District/Upazila fields; subtotal/shipping/discount/total computed strictly server-side from DB + saved snapshot | Backend API + Playwright | PASS |
| Manual checkout popup UX | Maroon `#800000` modal (`ManualPayModal`) with primary number Copy button, QR ("or scan"), read-only total + Copy, EN/BN steps, TrxID + BD sender + optional screenshot (no amount field) | Vitest + Playwright | PASS |
| Anti-fraud TrxID verification & locking | Unique partial DB index `{ provider, trxId }` handles concurrency; 1-time unverified TrxID correction; attempt limit lock; Admin must input received amount -> `Paid`, `Partial`, `Overpaid` (note required), or `Reject` (reason required; keeps order open) | Backend API + Playwright | PASS |
| Prepaid fulfilment guard & COD lifecycle | Prepaid orders cannot move to `Confirmed`/`Processing`/`Shipped` until `Paid`/`Overpaid`; COD never records a gateway label and marks `COD Collected` (`collectedAt`/`collectedBy`) upon `Delivered` | Backend API + Playwright | PASS |
| Order expiry & last-unit concurrency | Atomic conditional stock reservation; idempotent `stockReleased` on cancel/expiry; lazy + secured `/api/jobs/expire-orders` (`X-Job-Secret`); 2-browser race confirms strictly 1 winner | Backend API + Playwright | PASS |
| Order soft-hide, archive & Owner delete | Customers can hide cancelled/expired/unpaid orders; Admins archive/restore; permanent delete is Owner-only, requires reason + audit log, and blocks paid/collected/shipped/delivered orders | Backend API | PASS |
| Analytics & 90-day raw event TTL | Tracks `product_view`, `add_to_cart`, `checkout_start`, `order_complete`, `search`; links `visitorId` on login; excludes bots & staff; `DailyAnalytics` rollups; `Viewed but not purchased` & `Abandoned carts` in `/admin/analytics`; `/privacy` updated | Backend API + Playwright | PASS |

---

## 3. Feature & Route Verification Summary

| Area | Feature | How Tested | Result | Notes |
| --- | --- | --- | --- | --- |
| Public Storefront | Home, Products, Categories, Blog, Track, Contact, Privacy, 404, SEO metadata, responsive layout | Playwright (Desktop + Mobile) | PASS | 0 page errors, 0 unexpected 5xx responses, 0 horizontal overflow |
| Auth & Guards | Unauthenticated `/admin` and `/account` redirect to `/sign-in` | Playwright + Backend API | PASS | `401`/`403` enforced on protected API & proxy routes |
| Profile & UI | Profile update, avatar upload/crop, `UserAvatar` dropdown (`Settings` + `Logout`), theme toggle | Playwright | PASS | Maroon `#800000` UI & clean navbar verified |
| Products & Inputs | Multi-image upload, `NumberInput` empty/`0.00`/leading-zero rules, variants, analytics card, bulk delete | Playwright + Vitest | PASS | Validation errors rendered inline & in toasts |
| Admin Sidebar Badge | Unseen count (`0 -> 1 -> 2 -> 1 -> 0`), `"99+"` cap, browser tab title `(n) BERA Admin`, mute setting | Backend API + Playwright | PASS | Opens detail modal marks order seen |

---

## 4. Next.js Build Route & Rendering Strategy (`next build`)

| Route Pattern | Type | Rendering Strategy |
| --- | --- | --- |
| `/_not-found`, `/about`, `/contact`, `/privacy`, `/terms`, `/login`, `/register`, `/sign-in`, `/sign-up`, `/forgot-password`, `/robots.txt` | Page / Asset | `○ Static` (prerendered) |
| `/`, `/products`, `/products/[slug]`, `/categories`, `/categories/[slug]`, `/blog`, `/blog/[slug]`, `/cart`, `/wishlist`, `/checkout`, `/orders`, `/orders/[id]`, `/track`, `/sitemap.xml` | Storefront / Public | `ƒ Dynamic` (server-rendered on demand) |
| `/order/success`, `/order/failed`, `/order/cancelled` | Payment Result | `ƒ Dynamic` (verifies backend order status) |
| `/account`, `/account/addresses`, `/account/orders`, `/account/orders/[id]`, `/account/profile`, `/account/returns`, `/account/settings`, `/account/transactions` | Customer Dashboard | `ƒ Dynamic` (authenticated CSR/SSR) |
| `/admin`, `/admin/analytics`, `/admin/orders`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/categories`, `/admin/brands`, `/admin/coupons`, `/admin/customers`, `/admin/inventory`, `/admin/reports`, `/admin/returns`, `/admin/settings`, `/admin/transactions`, `/dashboard/*` | Admin Console | `ƒ Dynamic` (RBAC-protected admin shell) |
| `/api/health`, `/api/auth/*`, `/api/backend/*`, `/api/admin/orders/unseen-count`, `/api/admin/orders/mark-all-seen`, `/api/admin/orders/[id]/seen` | Next.js API / BFF | `ƒ Dynamic` (server handlers / proxies) |

---

## 5. Production Readiness & Cleanup Verification

- All mock/hardcoded stats, testimonials, product seed arrays, and fake payment gateway popups remain removed from UI components; empty states render with clear actions when unconfigured or empty.
- Demo seeding (`BERA-BACKEND/scripts/seed-demo.js`) refuses execution when `NODE_ENV=production` and leaves `manualPaymentMethods` empty/unconfigured by default.
- Manual testing verification guide added at [MANUAL_TEST_CHECKLIST.md](file:///c:/Users/webne/OneDrive/Desktop/bera-fashion/MANUAL_TEST_CHECKLIST.md).

---

## 6. Playwright Screenshots (`e2e-screenshots/`)

Captured cleanly across Desktop (`1280x800`) and Mobile (`390x844`) viewports during the passing E2E run:
- `desktop-home.png`, `mobile-home.png`
- `desktop-products.png`, `mobile-products.png`
- `desktop-signin.png`, `mobile-signin.png`
- `desktop-profile-light.png`, `mobile-profile-light.png`
- `desktop-profile-dark.png`, `mobile-profile-dark.png`
- `desktop-admin-product-new.png`, `mobile-admin-product-new.png`
- `desktop-admin-product-edit.png`, `mobile-admin-product-edit.png`
- `desktop-owner-pending-payment.png`, `mobile-owner-pending-payment.png`
- `desktop-manual-pay-modal.png`, `mobile-manual-pay-modal.png`
- `desktop-order-submitted-success.png`, `mobile-order-submitted-success.png`
- `desktop-cod-collected.png`, `mobile-cod-collected.png`
- `desktop-admin-analytics.png`
