# BERA Fashion — Manual QA & Security Verification Checklist

Use this checklist before production deployment or after changing payment, shipping, or admin settings.

---

## 1. Environment & Payment Gateway Guard
- [ ] Confirm `PAYMENT_SSLCOMMERZ_ENABLED=false` in production `.env`.
- [ ] Verify `/checkout` shows **no** SSLCommerz, card number, expiry, or CVC form.
- [ ] Verify `POST /api/v1/payments/sslcommerz/ipn` returns `404`.
- [ ] Verify `JOBS_SECRET` and `TOTP_ENCRYPTION_KEY` are set to strong random values in backend `.env`.
- [ ] Confirm `BREVO_API_KEY` and `MAIL_FROM="BERA E-Commerce" <...>` work for transactional emails.

---

## 2. Owner Payment Settings Hardening (Owner Role Only)
- [ ] Sign in as a regular **Admin** (not Owner) -> open `/admin/settings` -> verify receiving numbers are **masked** (`017****678`) and **Configure / Edit** buttons are hidden.
- [ ] Sign in as **Owner** -> open `/admin/settings` -> confirm unconfigured channels show an empty state and are **not** shown on storefront checkout.
- [ ] Verify persistent **2FA warning banner** appears until Owner enables TOTP.
- [ ] Configure **bKash** with an `11-digit` BD number (`017...`), Bangla QR PNG/JPG/WebP (`<= 2 MB`), and Owner password:
  - [ ] Try uploading an `.svg` file (even renamed `.png`) -> verify rejected (`400`).
  - [ ] Try an invalid password 5 times -> verify lockout protection activates.
  - [ ] Submit valid password -> verify change appears under **Pending Email Confirmations** and customers **still do not see** the new number yet.
- [ ] Open the confirmation email sent via Brevo -> click **Confirm Change**:
  - [ ] Verify bKash immediately becomes active for customers and `Last changed by <Owner> on <Date>` updates.
  - [ ] Verify clicking the same confirmation link a second time fails (`single-use`).
- [ ] Test **This wasn't me** alert link in Owner notification email -> confirm pending change is revoked and payment settings are locked (`paymentSettingsLocked: true`).

---

## 3. Shipping Zones & Server-Side Price Lock
- [ ] In `/admin/settings`, verify default shipping rates are **Inside Dhaka = 80 BDT**, **Outside Dhaka = 150 BDT** (and custom districts/areas can be edited by Admin/Owner).
- [ ] On `/checkout`, switch District between `Dhaka` (`৳80`) and `Chattogram` (`৳150`) -> confirm shipping updates immediately.
- [ ] Using DevTools Network tab / API client, submit `POST /api/v1/orders/checkout` with tampered `total: 1`, `subtotal: 1`, `shippingCharge: 0` -> confirm created order uses server-computed product prices + configured shipping charge.
- [ ] Update shipping rate after an order is created -> confirm the older order's saved snapshot does not change.

---

## 4. Customer Checkout Popup & Manual Mobile Banking Flow
- [ ] Open `Pay now` -> confirm popup lists only enabled methods (`bKash`, `Nagad`, `Rocket`, `COD`).
- [ ] Select **bKash**:
  - [ ] Verify receiving number + **Copy** button appear above QR (`or scan`), read-only total + **Copy** button, order reference, and EN/BN instructions.
  - [ ] Confirm **no** amount input field exists for the customer.
  - [ ] Enter an already-used TrxID -> verify duplicate TrxID is rejected (`409`).
  - [ ] Submit a fresh valid TrxID + BD sender number -> verify order moves to `Awaiting Payment` / `Awaiting Verification` with order number format `BERA-YYMMDD-0001`.
- [ ] On `/account/orders/[id]`, click **Correct TrxID (once)** while awaiting verification -> verify 1st correction succeeds and 2nd attempt is blocked (`409`).

---

## 5. Admin Verification Matrix & Fulfilment Lock
- [ ] Before verifying payment on a prepaid order, try updating status to `Confirmed` or `Shipped` in `/admin/orders` -> confirm blocked with warning (`Prepaid orders must be paid before dispatch`).
- [ ] Open the Verify Payment panel inside Order Detail Modal:
  - [ ] Enter **less** than total -> confirm status becomes **Partial**, `balanceDue` updates, and customer sees **Pay remaining balance**.
  - [ ] Customer pays balance with a new TrxID -> Admin enters remaining amount -> confirm status becomes **Paid**.
  - [ ] Enter **more** than total without an admin note -> confirm validation asks for refund/adjustment note; with note -> confirm **Overpaid by ৳X** badge shows.
  - [ ] Click **Reject Submission** with reason -> confirm order remains open (`Rejected`) with **Pay again**, **Switch to COD**, and **Cancel order** (does NOT auto-cancel).

---

## 6. Cash on Delivery (COD) & Protection Controls
- [ ] Place a COD order -> confirm order starts in `Pending` / `COD Pending` and **never** shows a gateway label (`gateway: null`).
- [ ] Step order through `Confirmed -> Processing -> Shipped -> Delivered` -> confirm payment automatically marks as **COD Collected** with `collectedAt` and `collectedBy`.
- [ ] Verify orders with high past cancellations trigger the **High Cancellation Risk** warning badge in Admin Order Detail.

---

## 7. Order Expiry, Stock Concurrency & Deletion Rules
- [ ] Call `POST /api/jobs/expire-orders` with `X-Job-Secret` header for an expired unpaid manual order -> confirm order moves to `Expired` and reserved variant stock is restored **once** (`stockReleased: true`).
- [ ] Test last-unit concurrency: with `1` unit left in stock, trigger checkout from two sessions simultaneously -> confirm strictly `1` succeeds and stock never goes negative.
- [ ] Verify Customer can soft-hide `Cancelled` / `Expired` / unpaid orders (`Hide`).
- [ ] Verify **Admin** can Archive/Restore orders, while **Permanent Delete** is Owner-only, requires a reason, and is **blocked** on any `Paid`, `Overpaid`, `COD Collected`, `Shipped`, or `Delivered` order.

---

## 8. Analytics & Privacy Compliance
- [ ] Browse a product, search a keyword, add to cart, and start checkout as a customer -> sign in -> confirm `visitorId` links events cleanly to `userId`.
- [ ] Confirm Admin/Staff/Owner browsing and search-engine bot UAs (`Googlebot`, `curl/`) do **not** create `events` documents.
- [ ] Open `/admin/analytics` -> inspect **Viewed but not purchased**, **Abandoned carts**, and **Top customer searches**.
- [ ] Open `/admin/products/[id]` -> confirm **Product performance** card displays live Views, Cart adds, Purchases, and Conversion %.
- [ ] Open `/privacy` -> confirm disclosure covers behavioural analytics, payment/card non-storage, bot/staff exclusion, and automatic 90-day raw event expiry.
