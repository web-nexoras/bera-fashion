import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "e2e-screenshots");
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

// Minimal valid 1x1 PNG buffer (68 bytes)
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function snap(page, projectName, slug) {
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${projectName}-${slug}.png`),
    fullPage: true,
  });
}

function trackBrowserErrors(page) {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  return { consoleErrors, pageErrors, failedRequests };
}

async function signInViaUi(page, email, password) {
  await page.goto("/sign-in");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"), {
    timeout: 15_000,
  });
}

async function fillCheckoutShipping(page, { district = "Dhaka", division = "Dhaka", phone = "01712345678" } = {}) {
  await page.locator('input[name="recipientName"]').fill("Ayesha Demo");
  await page.locator('input[name="phone"]').fill(phone);
  await page.locator('select[name="division"]').selectOption(division);
  await page.locator('select[name="district"]').selectOption(district);
  await page.locator('input[name="addressLine1"]').fill("House 12, Road 5, Block B");
  await page.locator('input[name="city"]').fill(district);
}

test.describe("BERA Fashion E2E Suite", () => {
  test("public pages, SEO metadata, privacy 90d analytics, disabled SSLCommerz 404, and responsive layout", async ({
    page,
  }, testInfo) => {
    const tracker = trackBrowserErrors(page);

    for (const route of ["/", "/products", "/categories", "/about", "/blog", "/contact", "/track", "/privacy"]) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow on ${route}`).toBe(false);
    }

    await page.goto("/privacy");
    await expect(page.getByText(/automatically deleted after 90 days/i)).toBeVisible();

    // Verify SSLCommerz gateway routes are unreachable (404) when PAYMENT_SSLCOMMERZ_ENABLED=false
    const sslCheck = await page.request.post("http://127.0.0.1:5055/api/v1/payments/sslcommerz/ipn", {
      data: {},
    });
    expect(sslCheck.status()).toBe(404);

    await page.goto("/");
    const title = await page.title();
    expect(title).toMatch(/BERA/i);
    await snap(page, testInfo.project.name, "home");

    await page.goto("/products");
    await expect(page.getByText(/Crimson Cable-Knit/i).first()).toBeVisible();
    await expect(page.getByTestId("product-star-rating").first()).toContainText(/\d\.\d/);
    await expect(page.getByTestId("product-stock-count").first()).toBeVisible();
    await snap(page, testInfo.project.name, "products");

    await page.goto("/non-existent-winter-page-404");
    await expect(page.getByText(/404|not found/i).first()).toBeVisible();

    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.failedRequests).toEqual([]);
  });

  test("unauthenticated guards redirect to sign-in", async ({ page }, testInfo) => {
    await page.goto("/account/profile");
    await expect(page).toHaveURL(/\/sign-in/);

    await page.goto("/admin/products");
    await expect(page).toHaveURL(/\/sign-in/);
    await snap(page, testInfo.project.name, "signin");
  });

  test("customer profile update, avatar upload/remove, UserAvatar menu, dark theme toggle, and password change", async ({
    page,
  }, testInfo) => {
    const tracker = trackBrowserErrors(page);

    await signInViaUi(page, "rafi.berademo@gmail.com", "Customer@123456");

    // Storefront profile avatar navigates customer directly to /account dashboard without opening a dropdown
    await page.goto("/");
    await page.getByRole("link", { name: /go to dashboard/i }).click();
    await expect(page).toHaveURL(/\/account(\/|$)/);

    await page.goto("/dashboard/settings/profile");
    await expect(page.getByRole("heading", { name: /Profile & security/i })).toBeVisible();
    await snap(page, testInfo.project.name, "profile-light");

    await page.getByLabel("Full name").fill("Rafiul Updated");
    await page.getByLabel("Bio").fill("Merino wool and winter knit collector.");

    const fileInput = page.locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]');
    await fileInput.setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    const cropDialog = page.getByRole("dialog", { name: /Crop & upload profile photo/i });
    await expect(cropDialog).toBeVisible();
    await cropDialog.getByRole("button", { name: /^upload photo$/i }).click();
    await expect(cropDialog).toHaveCount(0, { timeout: 10_000 });

    await page.getByRole("button", { name: /save changes/i }).click();
    await expect(page.getByText(/profile updated/i).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Rafiul Updated").first()).toBeVisible();

    await page.getByRole("button", { name: /open profile menu/i }).first().click();
    const menu = page.getByRole("menu", { name: /account menu/i });
    await expect(menu).toBeVisible();
    await expect(page.getByRole("menuitem")).toHaveCount(3);
    await expect(page.getByRole("menuitem", { name: /^profile$/i })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /^settings$/i })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /^logout$/i })).toBeVisible();
    await page.keyboard.press("Escape");
    const themeToggle = page.locator('button[aria-label="Toggle theme"]:visible').first();
    await themeToggle.click({ force: true });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await snap(page, testInfo.project.name, "profile-dark");
    await themeToggle.click({ force: true });

    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.failedRequests).toEqual([]);
  });

  test("admin product upload, NumberInput behavior, validation errors, image management, analytics card & bulk delete", async ({
    page,
  }, testInfo) => {
    const tracker = trackBrowserErrors(page);

    await signInViaUi(page, "berademo.admin@gmail.com", "Admin@123456");

    // Storefront profile avatar navigates admin directly to /admin dashboard
    await page.goto("/");
    await page.getByRole("link", { name: /go to dashboard/i }).click();
    await expect(page).toHaveURL(/\/admin(\/|$)/);

    // Inside admin dashboard, clicking profile avatar shows strictly Profile, Settings, and Logout
    await page.getByRole("button", { name: /open profile menu/i }).first().click();
    await expect(page.getByRole("menu", { name: /account menu/i })).toBeVisible();
    await expect(page.getByRole("menuitem")).toHaveCount(3);
    await expect(page.getByRole("menuitem", { name: /^profile$/i })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /^settings$/i })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /^logout$/i })).toBeVisible();
    await page.keyboard.press("Escape");

    for (const adminRoute of [
      "/admin",
      "/admin/analytics",
      "/admin/reports",
      "/admin/orders",
      "/admin/categories",
      "/admin/brands",
      "/admin/inventory",
      "/admin/coupons",
      "/admin/customers",
      "/admin/returns",
      "/admin/transactions",
      "/admin/settings",
    ]) {
      await page.goto(adminRoute);
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(/We hit a snag/i)).toHaveCount(0);
    }

    await page.goto("/admin/products/new");
    await snap(page, testInfo.project.name, "admin-product-new");

    const priceInput = page.locator('input[name="basePrice"]');
    await expect(priceInput).toHaveValue("");
    await expect(priceInput).toHaveAttribute("placeholder", "0.00");
    await expect(priceInput).toHaveAttribute("inputmode", "decimal");
    await priceInput.fill("05");
    await expect(priceInput).toHaveValue("5");
    await priceInput.fill("2790.50");
    await expect(priceInput).toHaveValue("2790.50");

    await page.locator('input[name="name"]').fill(`E2E Winter Pullover ${Date.now()}`);
    await page.locator('input[name="sku"]').fill(`E2E-SKU-${Date.now()}`);
    await page.locator('select[name="category"]').selectOption({ index: 1 });
    await page.locator('textarea[name="description"]').fill("Too short");
    await page.getByRole("button", { name: /create product/i }).click();
    await expect(page.getByText(/Description must be at least 10 characters/i).first()).toBeVisible();

    await page
      .locator('textarea[name="description"]')
      .fill("Warm cashmere-blend winter sweater created during Playwright E2E.");
    const imagePicker = page.locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]');
    await imagePicker.setInputFiles([
      { name: "front.png", mimeType: "image/png", buffer: TINY_PNG },
      { name: "back.png", mimeType: "image/png", buffer: TINY_PNG },
    ]);
    await expect(page.getByText("Cover").first()).toBeVisible();

    await page.getByRole("button", { name: /create product/i }).click();
    await page.waitForURL(/\/admin\/products\/[a-f0-9]{24}/i, { timeout: 15_000 });
    await expect(page.getByText(/Product performance/i)).toBeVisible();
    await expect(page.getByText(/Product gallery \(2\)/i)).toBeVisible();

    await page.locator('input[name="variantSku"]').fill(`VAR-${Date.now()}`);
    await page.locator('input[name="variantPrice"]').fill("2790");
    await page.locator('input[name="variantStock"]').fill("15");
    await page.getByRole("button", { name: /add variant/i }).click();
    await expect(page.getByText(/Variant added/i).first()).toBeVisible();
    await snap(page, testInfo.project.name, "admin-product-edit");

    await page.goto("/admin/products");
    const searchBox = page.getByPlaceholder(/Search by product name or SKU/i);
    await searchBox.fill("E2E Winter Pullover");
    await expect(page.getByText(/E2E Winter Pullover/i).first()).toBeVisible();

    await page.getByLabel(/Select E2E Winter Pullover/i).first().check();
    await page.getByRole("button", { name: /Delete selected/i }).click();
    await page.getByRole("button", { name: /Delete all/i }).click();
    await expect(page.getByText(/deleted/i).first()).toBeVisible();

    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.failedRequests).toEqual([]);
  });

  test("COD-only checkout, dashboard navigation, visitor and product analytics", async ({ page, browser }, testInfo) => {
    const tracker = trackBrowserErrors(page);
    const paymentConfig = await (await page.request.get("http://127.0.0.1:5055/api/v1/payments/config")).json();
    expect(paymentConfig.data.codEnabled).toBe(true);
    expect(paymentConfig.data.gateway).toBeNull();
    expect(paymentConfig.data.manualMethods).toEqual([]);

    await signInViaUi(page, "ayesha.berademo@gmail.com", "Customer@123456");
    await page.goto("/products/crimson-cable-knit-ladies-sweater");
    await expect(page.getByRole("heading", { name: /Crimson Cable-Knit/i })).toBeVisible();
    await page.getByRole("button", { name: /add to bag|add to cart/i }).first().click();
    await page.goto("/checkout");
    await fillCheckoutShipping(page);
    await expect(page.getByRole("heading", { name: "Payment method" })).toBeVisible();
    await expect(page.getByText("Cash on Delivery", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/bKash|Nagad|Rocket|SSLCommerz/i)).toHaveCount(0);
    await page.getByRole("button", { name: /Place COD order/i }).click();
    const codDialog = page.getByRole("dialog", { name: /Confirm your order/i });
    await expect(codDialog).toBeVisible();
    await codDialog.getByRole("button", { name: /Confirm Cash on Delivery/i }).click();
    await page.waitForURL(/\/account\/orders\/[a-f0-9]{24}/i, { timeout: 15_000 });

    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminContext.newPage();
    await signInViaUi(adminPage, "berademo.admin@gmail.com", "Admin@123456");
    await adminPage.goto("/admin");
    await adminPage.getByRole("link", { name: /Total orders/i }).click();
    await expect(adminPage).toHaveURL(/\/admin\/orders/);
    await adminPage.goto("/admin/reports");
    await expect(adminPage.getByRole("heading", { name: "Recent visitors" })).toBeVisible();
    await expect(adminPage.getByRole("heading", { name: "Most viewed products" })).toBeVisible();
    await adminContext.close();

    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.failedRequests).toEqual([]);
  });

  test.skip("Legacy mobile-wallet checkout flow (mobile payments are temporarily disabled)", async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(90_000);
    const tracker = trackBrowserErrors(page);
    await page.request.post("http://127.0.0.1:5055/e2e-reset-payments");

    // 1. Owner configures bKash -> pending email confirmation keeps customer payment list free of unconfirmed bKash
    await signInViaUi(page, "berademo.owner@gmail.com", "Owner@123456");
    await page.goto("/admin/settings");
    await expect(page.getByText(/Enable 2-Step Verification \(TOTP\) on your Owner account/i)).toBeVisible();
    await page.getByRole("button", { name: /^Configure bKash$/i }).click();
    const ownerDialog = page.getByRole("dialog", { name: /Configure bKash/i });
    await expect(ownerDialog).toBeVisible();
    await ownerDialog.locator('input[inputmode="numeric"]').fill("01712345678");
    await ownerDialog
      .locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]')
      .setInputFiles({ name: "bkash-qr.png", mimeType: "image/png", buffer: TINY_PNG });
    await ownerDialog.locator('input[type="password"]').fill("Owner@123456");
    await ownerDialog.getByRole("button", { name: /Send Confirmation Email/i }).click();
    await expect(page.getByText(/Pending Email Confirmations/i)).toBeVisible({ timeout: 10_000 });
    await snap(page, testInfo.project.name, "owner-pending-payment");

    // Before clicking link: customer config has zero manual methods
    const beforeConfirmCfg = await (await page.request.get("http://127.0.0.1:5055/api/v1/payments/config")).json();
    expect(beforeConfirmCfg.data.manualMethods).toEqual([]);

    // Extract single-use confirmation token from captured Owner email
    const emailLog = await (await page.request.get("http://127.0.0.1:5055/e2e-last-emails")).json();
    const confirmEntry = [...emailLog.data].reverse().find((e) => JSON.stringify(e).includes("confirmPaymentChange="));
    const tokenMatch = JSON.stringify(confirmEntry).match(/confirmPaymentChange=([a-f0-9]+)/i);
    expect(tokenMatch?.[1]).toBeTruthy();
    await page.goto(`/admin/settings?confirmPaymentChange=${tokenMatch[1]}`);
    await expect(page.getByText(/01712345678|01712-345678/i).first()).toBeVisible({ timeout: 10_000 });

    const afterConfirmCfg = await (await page.request.get("http://127.0.0.1:5055/api/v1/payments/config")).json();
    expect(afterConfirmCfg.data.manualMethods.some((m) => m.id === "bkash")).toBe(true);

    // 2. Admin dashboard window to verify unseen badge & manual verification flows
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminContext.newPage();
    await signInViaUi(adminPage, "berademo.admin@gmail.com", "Admin@123456");
    await adminPage.goto("http://127.0.0.1:3055/admin");
    await adminPage.waitForLoadState("networkidle");
    const badgeLocator = adminPage.locator('[data-testid="admin-orders-unseen-badge"]');
    const initialBadgeCount = await badgeLocator.count();
    const initialBadgeText = initialBadgeCount > 0 ? await badgeLocator.textContent() : "0";
    const initialUnseen = Number(String(initialBadgeText || "0").replace(/\D/g, "")) || 0;

    // 3. Customer shops (tracked view + search), tests Inside Dhaka 80 vs Outside Dhaka 150, submits bKash TrxID
    const custContext = await browser.newContext({ viewport: page.viewportSize() || { width: 1280, height: 800 } });
    const custPage = await custContext.newPage();
    await signInViaUi(custPage, "ayesha.berademo@gmail.com", "Customer@123456");

    await custPage.goto("/products?search=Sweater");
    await custPage.goto("/products/crimson-cable-knit-ladies-sweater");
    await expect(custPage.getByRole("heading", { name: /Crimson Cable-Knit/i })).toBeVisible();
    await custPage.getByRole("button", { name: /add to bag|add to cart/i }).first().click();
    await expect(custPage.getByText(/added to/i).first()).toBeVisible();

    await custPage.goto("/checkout");
    await fillCheckoutShipping(custPage, { division: "Dhaka", district: "Dhaka" });
    await expect(custPage.getByTestId("checkout-shipping-fee")).toContainText("80");
    await custPage.locator('select[name="division"]').selectOption("Chattogram");
    await custPage.locator('select[name="district"]').selectOption("Chattogram");
    await expect(custPage.getByTestId("checkout-shipping-fee")).toContainText("150");
    await fillCheckoutShipping(custPage, { division: "Dhaka", district: "Dhaka" });
    await expect(custPage.getByTestId("checkout-shipping-fee")).toContainText("80");

    await custPage.getByRole("button", { name: /pay now/i }).click();
    const payModal = custPage.getByRole("dialog", { name: /Complete Payment/i });
    await expect(payModal).toBeVisible();
    await payModal.getByRole("radio", { name: /bKash/i }).click();
    await expect(payModal.getByText(/01712-345678|01712345678/).first()).toBeVisible();
    const trxSuffix = String(Date.now()).slice(-6);
    await payModal.getByLabel(/Transaction ID/i).fill(`BK${trxSuffix}01`);
    await payModal.getByPlaceholder("e.g. 01712345678").fill("01799887766");
    await snap(custPage, testInfo.project.name, "manual-pay-modal");
    await payModal.getByRole("button", { name: /Submit bKash TrxID/i }).click();

    await custPage.waitForURL(/\/order\/success/i, { timeout: 15_000 });
    await expect(custPage.getByText(/BERA-\d{6}-\d{4}/).first()).toBeVisible();
    await snap(custPage, testInfo.project.name, "order-submitted-success");
    const firstOrderId = new URL(custPage.url()).searchParams.get("orderId");

    // Admin badge increments +1 without reload
    await adminPage.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(adminPage.getByTestId("admin-orders-unseen-badge")).toHaveText(String(initialUnseen + 1), {
      timeout: 10_000,
    });

    // Admin verifies order: Partial first -> Reject flow -> Customer pays balance -> Paid
    await adminPage.goto(`http://127.0.0.1:3055/admin/orders`);
    await adminPage.getByRole("button", { name: /^View order$/i }).first().click();
    const orderModal = adminPage.getByRole("dialog");
    await expect(orderModal).toBeVisible();
    const totalMatch = (await orderModal.textContent()).match(/Total.*?৳([\d,]+)/s);
    const orderTotal = Number((totalMatch?.[1] || "2370").replace(/,/g, ""));

    // Verify partial amount (500 BDT) -> Partial
    await orderModal.locator('input[inputmode="decimal"]').fill("500");
    await orderModal.getByRole("button", { name: /Confirm Received Amount/i }).click();
    await expect(orderModal.getByText(/Partial/i).first()).toBeVisible({ timeout: 10_000 });
    await adminPage.getByRole("button", { name: /^Close dialog$/i }).click();

    // Customer checks order detail, sees Partial + balance due, pays remaining balance with new TrxID
    await custPage.goto(`/account/orders/${firstOrderId}`);
    await expect(custPage.getByText(/Partial/i).first()).toBeVisible();
    await custPage.getByRole("button", { name: /Pay remaining balance|Pay again/i }).first().click();
    const balanceModal = custPage.getByRole("dialog", { name: /Complete Payment/i });
    await balanceModal.getByLabel(/Transaction ID/i).fill(`BK${trxSuffix}02`);
    await balanceModal.getByPlaceholder("e.g. 01712345678").fill("01799887766");
    await balanceModal.getByRole("button", { name: /Submit bKash TrxID/i }).click();
    await custPage.waitForURL(/\/order\/success/i, { timeout: 15_000 });

    // Admin verifies remaining balance -> Paid
    await adminPage.goto(`http://127.0.0.1:3055/admin/orders`);
    await adminPage.getByRole("button", { name: /^View order$/i }).first().click();
    const orderModal2 = adminPage.getByRole("dialog");
    await orderModal2.locator('input[inputmode="decimal"]').fill(String(orderTotal - 500));
    await orderModal2.getByRole("button", { name: /Confirm Received Amount/i }).click();
    await expect(orderModal2.getByText(/^Paid$/i).first()).toBeVisible({ timeout: 10_000 });
    await adminPage.getByRole("button", { name: /^Close dialog$/i }).click();

    // 4. COD order flow -> Admin steps to Delivered -> COD Collected
    await custPage.goto("/products/oatmeal-fleece-cozy-sweatshirt");
    await custPage.getByRole("button", { name: /add to bag|add to cart/i }).first().click();
    await expect(custPage.getByText(/added to/i).first()).toBeVisible();
    await custPage.goto("/checkout");
    await fillCheckoutShipping(custPage);
    await custPage.getByRole("button", { name: /pay now/i }).click();
    const codModal = custPage.getByRole("dialog", { name: /Complete Payment/i });
    await codModal.getByRole("radio", { name: /Cash on Delivery/i }).click();
    await codModal.getByRole("button", { name: /Confirm Cash on Delivery/i }).click();
    await custPage.waitForURL(/\/account\/orders\/[a-f0-9]{24}/i, { timeout: 15_000 });
    const codOrderUrl = custPage.url();
    const codOrderId = codOrderUrl.match(/orders\/([a-f0-9]{24})/i)?.[1];

    // Step COD order through Confirmed -> Processing -> Shipped -> Delivered via admin API & reload to assert Collected
    await adminPage.evaluate(async (id) => {
      for (const status of ["confirmed", "processing", "shipped", "delivered"]) {
        await fetch(`/api/backend/orders/admin/${id}/status`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
      }
    }, codOrderId);
    await custPage.reload();
    await expect(custPage.getByText(/COD Collected/i).first()).toBeVisible({ timeout: 10_000 });
    await snap(custPage, testInfo.project.name, "cod-collected");

    // 5. Reject then Resubmit + Expiry job test via awaiting-payment bKash order
    await custPage.goto("/products/crimson-cable-knit-ladies-sweater");
    await custPage.getByRole("button", { name: /add to bag|add to cart/i }).first().click();
    await expect(custPage.getByText(/added to/i).first()).toBeVisible();
    await custPage.goto("/checkout");
    await fillCheckoutShipping(custPage);
    await custPage.getByRole("button", { name: /pay now/i }).click();
    const rejModal = custPage.getByRole("dialog", { name: /Complete Payment/i });
    await rejModal.getByRole("radio", { name: /bKash/i }).click();
    await rejModal.getByLabel(/Transaction ID/i).fill(`BK${trxSuffix}03`);
    await rejModal.getByPlaceholder("e.g. 01712345678").fill("01799887766");
    await rejModal.getByRole("button", { name: /Submit bKash TrxID/i }).click();
    await custPage.waitForURL(/\/order\/success/i, { timeout: 15_000 });
    const rejOrderId = new URL(custPage.url()).searchParams.get("orderId");

    // Admin rejects -> Customer resubmits -> Backdated order expires via /api/jobs/expire-orders
    await adminPage.evaluate(async (id) => {
      await fetch(`/api/backend/payments/admin/${id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", rejectionReason: "E2E TrxID mismatch check" }),
      });
    }, rejOrderId);
    await custPage.goto(`/account/orders/${rejOrderId}`);
    await expect(custPage.getByText(/Rejected/i).first()).toBeVisible({ timeout: 10_000 });

    await custPage.getByRole("button", { name: /Pay again/i }).click();
    const resubModal = custPage.getByRole("dialog", { name: /Complete Payment/i });
    await resubModal.getByLabel(/Transaction ID/i).fill(`BK${trxSuffix}04`);
    await resubModal.getByPlaceholder("e.g. 01712345678").fill("01799887766");
    await resubModal.getByRole("button", { name: /Submit bKash TrxID/i }).click();
    await custPage.waitForURL(/\/order\/success/i, { timeout: 15_000 });

    // Reject again so the unverified/rejected order stays in EXPIRABLE_PAYMENT_STATUSES, then expire via job
    await adminPage.evaluate(async (id) => {
      await fetch(`/api/backend/payments/admin/${id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", rejectionReason: "Simulated unpaid timeout trigger" }),
      });
    }, rejOrderId);
    await page.request.post("http://127.0.0.1:5055/e2e-backdate-order", { data: { orderId: rejOrderId } });
    await page.request.post("http://127.0.0.1:5055/api/jobs/expire-orders", {
      headers: { "x-job-secret": "e2e-jobs-secret" },
    });
    await custPage.goto(`/account/orders/${rejOrderId}`);
    await expect(custPage.getByText(/Expired/i).first()).toBeVisible({ timeout: 10_000 });

    // 6. Verify Admin Analytics page shows real data
    await adminPage.goto("http://127.0.0.1:3055/admin/analytics");
    await expect(adminPage.getByRole("heading", { name: "Viewed but not purchased", exact: true })).toBeVisible();
    await expect(adminPage.getByRole("heading", { name: "Abandoned carts", exact: true })).toBeVisible();
    await snap(adminPage, "desktop", "admin-analytics");

    await adminContext.close();
    await custContext.close();

    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.failedRequests).toEqual([]);
  });

  test("two browsers racing for the last inventory unit: strictly one succeeds", async ({ browser }) => {
    const reqCtx = await browser.newContext();
    await reqCtx.request.post("http://127.0.0.1:5055/e2e-restock-last-unit");
    await reqCtx.close();

    const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    await Promise.all([
      signInViaUi(pageA, "ayesha.berademo@gmail.com", "Customer@123456"),
      signInViaUi(pageB, "rafi.berademo@gmail.com", "Customer@123456"),
    ]);

    await Promise.all([
      pageA.goto("http://127.0.0.1:3055/products/last-unit-cashmere-cardigan"),
      pageB.goto("http://127.0.0.1:3055/products/last-unit-cashmere-cardigan"),
    ]);
    await expect(pageA.getByText(/Only 1 left in stock/i).first()).toBeVisible();

    await Promise.all([
      pageA.getByRole("button", { name: /add to bag|add to cart/i }).first().click(),
      pageB.getByRole("button", { name: /add to bag|add to cart/i }).first().click(),
    ]);
    await Promise.all([
      expect(pageA.getByText(/added to/i).first()).toBeVisible(),
      expect(pageB.getByText(/added to/i).first()).toBeVisible(),
    ]);

    await Promise.all([
      pageA.goto("http://127.0.0.1:3055/checkout"),
      pageB.goto("http://127.0.0.1:3055/checkout"),
    ]);
    await Promise.all([
      fillCheckoutShipping(pageA, { phone: "01711223344" }),
      fillCheckoutShipping(pageB, { phone: "01811223344" }),
    ]);

    await Promise.all([
      pageA.getByRole("button", { name: /Place COD order/i }).click(),
      pageB.getByRole("button", { name: /Place COD order/i }).click(),
    ]);

    const modalA = pageA.getByRole("dialog", { name: /Complete Payment/i });
    const modalB = pageB.getByRole("dialog", { name: /Complete Payment/i });
    await Promise.all([
      modalA.getByRole("radio", { name: /Cash on Delivery/i }).click(),
      modalB.getByRole("radio", { name: /Cash on Delivery/i }).click(),
    ]);

    const btnA = modalA.getByRole("button", { name: /Confirm Cash on Delivery/i });
    const btnB = modalB.getByRole("button", { name: /Confirm Cash on Delivery/i });
    await Promise.all([btnA.click(), btnB.click()]);

    await pageA.waitForTimeout(3000);
    await pageB.waitForTimeout(3000);

    const urlA = pageA.url();
    const urlB = pageB.url();
    const successCount = [/\/account\/orders\//.test(urlA), /\/account\/orders\//.test(urlB)].filter(Boolean).length;
    expect(successCount).toBe(1);

    // After the last unit is sold, both product detail and product catalog card show "Out of Stock" on top of the product
    await pageA.goto("http://127.0.0.1:3055/products/last-unit-cashmere-cardigan");
    await expect(pageA.getByRole("main").getByTestId("detail-out-of-stock-overlay")).toHaveText("Out of Stock");
    await pageA.goto("http://127.0.0.1:3055/products?search=Last-Unit");
    await expect(pageA.getByRole("main").getByTestId("product-out-of-stock-overlay").first()).toHaveText("Out of Stock");
    await expect(pageA.getByRole("main").getByTestId("product-stock-count").first()).toHaveText("Out of Stock (0)");

    await ctxA.close();
    await ctxB.close();
  });
});
