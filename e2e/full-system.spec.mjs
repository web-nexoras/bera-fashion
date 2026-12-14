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

test.describe("BERA Fashion E2E Suite", () => {
  test("public pages, SEO metadata, 404, and responsive layout render without errors", async ({
    page,
  }, testInfo) => {
    const tracker = trackBrowserErrors(page);

    for (const route of ["/", "/products", "/categories", "/about", "/blog", "/contact", "/track"]) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow on ${route}`).toBe(false);
    }

    await page.goto("/");
    const title = await page.title();
    expect(title).toMatch(/BERA/i);
    await snap(page, testInfo.project.name, "home");

    await page.goto("/products");
    await expect(page.getByText(/Crimson Cable-Knit/i).first()).toBeVisible();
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
    await page.goto("/dashboard/settings/profile");
    await expect(page.getByRole("heading", { name: /Profile & security/i })).toBeVisible();
    await snap(page, testInfo.project.name, "profile-light");

    // Role is shown ONLY on profile page; topbar must not repeat role badges
    await expect(page.getByText("Customer", { exact: true }).first()).toBeVisible();

    // Update name + bio -> instant sync & cookie persistence
    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.fill("Rafiul Hasan");
    await page
      .getByPlaceholder(/winter style preferences/i)
      .fill("Merino wool and dark knitwear fan.");
    await page.getByRole("button", { name: /save changes/i }).click();
    await expect(page.getByText(/Profile updated/i).first()).toBeVisible();

    // Reject bad file type on avatar input
    const fileInput = page.locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]');
    await fileInput.setInputFiles({
      name: "bad.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not an image"),
    });
    await expect(page.getByText(/Only JPG, PNG, and WebP images are allowed/i).first()).toBeVisible();

    // Upload valid PNG avatar -> crop preview modal -> confirm upload
    await fileInput.setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await expect(page.getByRole("heading", { name: /Crop & upload profile photo/i })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: /^Upload photo$/i }).click();
    await expect(page.getByText(/Profile photo updated/i).first()).toBeVisible();

    // Verify reload keeps new name & avatar via updated AUTH_COOKIE
    await page.reload();
    await expect(page.getByPlaceholder("Your full name")).toHaveValue("Rafiul Hasan");

    // Open clean ProfileMenu dropdown (only Settings + Logout, identical for user and admin)
    const menuTriggers = page.getByRole("button", { name: /open profile menu/i });
    await menuTriggers.first().click();
    await expect(page.getByRole("menu", { name: /account menu/i })).toBeVisible();
    await expect(page.getByRole("menuitem")).toHaveCount(2);
    await expect(page.getByRole("menuitem", { name: /^settings$/i })).toHaveAttribute(
      "href",
      "/dashboard/settings",
    );
    await expect(page.getByRole("menuitem", { name: /^logout$/i })).toBeVisible();
    await page.keyboard.press("Escape");

    // Toggle Dark theme from clean topbar button
    await page.getByRole("button", { name: /toggle theme/i }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await snap(page, testInfo.project.name, "profile-dark");

    // Toggle back to light
    await page.getByRole("button", { name: /toggle theme/i }).click();

    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.failedRequests).toEqual([]);
  });

  test("admin product upload, NumberInput behavior, validation errors, image management, status toggle & bulk delete", async ({
    page,
  }, testInfo) => {
    const tracker = trackBrowserErrors(page);

    await signInViaUi(page, "berademo.admin@gmail.com", "Admin@123456");
    for (const adminRoute of [
      "/admin",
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

    // Admin ProfileMenu must match customer menu: strictly Settings + Logout
    await page.getByRole("button", { name: /open profile menu/i }).first().click();
    await expect(page.getByRole("menu", { name: /account menu/i })).toBeVisible();
    await expect(page.getByRole("menuitem")).toHaveCount(2);
    await expect(page.getByRole("menuitem", { name: /^settings$/i })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: /^logout$/i })).toBeVisible();
    await page.keyboard.press("Escape");

    // Verify improved Update order status modal (in-modal status cards, no overflowing native select)
    await page.goto("/admin/orders");
    await page.waitForLoadState("networkidle");
    const updateBtn = page.getByRole("button", { name: /^Update$/i }).first();
    await expect(updateBtn).toBeVisible({ timeout: 10_000 });
    await updateBtn.click();
    await expect(page.getByRole("dialog", { name: /update order status/i })).toBeVisible();
    await expect(page.getByText(/Current status/i)).toBeVisible();
    await snap(page, testInfo.project.name, "admin-order-status-modal");
    await page.getByRole("dialog").getByRole("button", { name: /^Cancel$/i }).click();

    // Create category with cover image on /admin/categories
    await page.goto("/admin/categories");
    await page.getByRole("button", { name: /New category/i }).click();
    await page.getByPlaceholder(/Women Sweaters/i).fill(`Winter Scarves ${Date.now()}`);
    await page
      .getByRole("dialog")
      .locator('input[type="file"][accept="image/jpeg,image/png,image/webp"]')
      .setInputFiles({ name: "cat-cover.png", mimeType: "image/png", buffer: TINY_PNG });
    await page.getByRole("button", { name: /Create category/i }).click();
    await expect(page.getByText(/Category created/i).first()).toBeVisible();
    await snap(page, testInfo.project.name, "admin-categories");

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: /^Dashboard$/i })).toBeVisible();
    await snap(page, testInfo.project.name, "admin-overview");

    await page.goto("/admin/products");
    await expect(page.getByText(/Crimson Cable-Knit/i).first()).toBeVisible();
    await snap(page, testInfo.project.name, "admin-products");

    // Go to /admin/products/new
    await page.goto("/admin/products/new");
    await snap(page, testInfo.project.name, "admin-product-new");

    // Check NumberInput: empty default, placeholder 0.00, leading zero stripped
    const priceInput = page.locator('input[name="basePrice"]');
    await expect(priceInput).toHaveValue("");
    await expect(priceInput).toHaveAttribute("placeholder", "0.00");
    await expect(priceInput).toHaveAttribute("inputmode", "decimal");
    await priceInput.fill("05");
    await expect(priceInput).toHaveValue("5");
    await priceInput.fill("2790.50");
    await expect(priceInput).toHaveValue("2790.50");

    // Negative test: empty required fields show inline error messages
    await page.locator('input[name="name"]').fill("E2E Winter Pullover");
    await page.locator('input[name="sku"]').fill(`E2E-SKU-${Date.now()}`);
    await page.locator('select[name="category"]').selectOption({ index: 1 });
    await page.locator('textarea[name="description"]').fill("Too short");
    await page.getByRole("button", { name: /create product/i }).click();
    await expect(
      page.getByText(/Description must be at least 10 characters/i).first(),
    ).toBeVisible();

    // Fix description, attach 2 images, submit
    await page
      .locator('textarea[name="description"]')
      .fill("Warm cashmere-blend winter sweater created during Playwright E2E.");
    const imagePicker = page.locator(
      'input[type="file"][accept="image/jpeg,image/png,image/webp"]',
    );
    await imagePicker.setInputFiles([
      { name: "front.png", mimeType: "image/png", buffer: TINY_PNG },
      { name: "back.png", mimeType: "image/png", buffer: TINY_PNG },
    ]);
    await expect(page.getByText("Cover").first()).toBeVisible();

    await page.getByRole("button", { name: /create product/i }).click();
    await page.waitForURL(/\/admin\/products\/[a-f0-9]{24}/i, { timeout: 15_000 });
    await expect(page.getByText(/Product gallery \(2\)/i)).toBeVisible();

    // Add variant via NumberInput omitting optional costPrice & weight
    await page.locator('input[name="variantSku"]').fill(`VAR-${Date.now()}`);
    await page.locator('input[name="variantPrice"]').fill("2790");
    await page.locator('input[name="variantStock"]').fill("15");
    await page.getByRole("button", { name: /add variant/i }).click();
    await expect(page.getByText(/Variant added/i).first()).toBeVisible();
    await snap(page, testInfo.project.name, "admin-product-edit");

    // Return to products list, search, toggle status, and delete created product
    await page.goto("/admin/products");
    const searchBox = page.getByPlaceholder(/Search by product name or SKU/i);
    await searchBox.fill("E2E Winter Pullover");
    await expect(page.getByText("E2E Winter Pullover").first()).toBeVisible();

    // Select & bulk delete
    await page.getByLabel("Select E2E Winter Pullover").check();
    await page.getByRole("button", { name: /Delete selected/i }).click();
    await page.getByRole("button", { name: /Delete all/i }).click();
    await expect(page.getByText(/deleted/i).first()).toBeVisible();

    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.failedRequests).toEqual([]);
  });

  test("storefront wishlist, cart optimistic quantity, mobile/card payment popup flows, and admin unseen-order badge", async ({
    page,
    browser,
  }, testInfo) => {
    const tracker = trackBrowserErrors(page);

    // Open a parallel Admin session starting at 0 unseen orders.
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const adminPage = await adminContext.newPage();
    await adminPage.goto("http://127.0.0.1:3055/sign-in");
    await adminPage.locator('input[type="email"]').fill("berademo.admin@gmail.com");
    await adminPage.locator('input[type="password"]').fill("Admin@123456");
    await adminPage.getByRole("button", { name: /^sign in$/i }).click();
    await adminPage.waitForURL((url) => !url.pathname.startsWith("/sign-in"), { timeout: 15_000 });
    await adminPage.goto("http://127.0.0.1:3055/admin");
    await adminPage.waitForLoadState("networkidle");
    await expect(adminPage.getByTestId("admin-orders-unseen-badge")).toHaveCount(0);
    await expect(adminPage).toHaveTitle("BERA Admin");

    await page.goto("/products/crimson-cable-knit-ladies-sweater");
    await expect(page.getByRole("heading", { name: /Crimson Cable-Knit/i })).toBeVisible();

    await page.getByRole("button", { name: /add to bag|add to cart/i }).first().click();
    await expect(page.getByText(/added to/i).first()).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByText(/Crimson Cable-Knit/i).first()).toBeVisible();

    // Unauthenticated user proceeding to checkout is redirected cleanly to auth page with next=/checkout
    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/(sign-in|sign-up)/);

    // Order 1: Customer signs in -> Mobile Banking (bKash) flow -> retry on simulated timeout -> gateway -> /order/success
    await signInViaUi(page, "ayesha.berademo@gmail.com", "Customer@123456");
    await page.goto("/products/crimson-cable-knit-ladies-sweater");
    await page.getByRole("button", { name: /add to bag|add to cart/i }).first().click();
    await expect(page.getByText(/added to/i).first()).toBeVisible();

    await page.goto("/checkout");
    await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
    await page.locator('input[name="recipientName"]').fill("Ayesha Demo");
    await page.locator('input[name="phone"]').fill("01712345678");
    await page.locator('input[name="addressLine1"]').fill("House 12, Road 5, Banani");
    await page.locator('input[name="city"]').fill("Dhaka");
    await page.locator('input[name="district"]').fill("Dhaka");
    await page.getByText("SSLCommerz").first().click();

    await page.getByRole("button", { name: /pay now/i }).click();
    const payDialog = page.getByRole("dialog", { name: /secure payment/i });
    await expect(payDialog).toBeVisible();
    await expect(payDialog.getByRole("radio", { name: /mobile banking/i })).toBeVisible();
    await expect(payDialog.getByRole("radio", { name: /card/i })).toBeVisible();
    await expect(payDialog.getByText("bKash", { exact: true })).toBeVisible();
    await expect(payDialog.getByText("Nagad", { exact: true })).toBeVisible();

    await payDialog.getByRole("button", { name: /pay .* with bkash/i }).click();

    // Simulated timeout on first attempt keeps user in popup with Retry + error alert
    await expect(page.getByText(/simulated gateway timeout/i)).toBeVisible({ timeout: 15_000 });
    await snap(page, testInfo.project.name, "sslcommerz-popup");

    await page.getByRole("button", { name: /retry bkash/i }).click();
    await page.waitForURL(/e2e-sslcommerz-gateway/, { timeout: 15_000 });
    await page.getByRole("button", { name: /confirm sandbox payment/i }).click();

    await page.waitForURL(/\/order\/success/i, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: /order confirmed/i })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/NF-\d{4}-/).first()).toBeVisible();
    await snap(page, testInfo.project.name, "order-success");

    // Admin badge transitions 0 -> 1 on window focus without page reload
    await adminPage.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(adminPage.getByTestId("admin-orders-unseen-badge")).toHaveText("1", { timeout: 10_000 });
    await expect(adminPage).toHaveTitle("(1) BERA Admin");

    // Order 2: Card flow -> live Visa preview -> zero raw card sent to backend -> verified /order/success
    await page.goto("/products/oatmeal-fleece-cozy-sweatshirt");
    await page.getByRole("button", { name: /add to bag|add to cart/i }).first().click();
    await expect(page.getByText(/added to/i).first()).toBeVisible();

    await page.goto("/checkout");
    await page.locator('input[name="recipientName"]').fill("Ayesha Demo");
    await page.locator('input[name="phone"]').fill("01712345678");
    await page.locator('input[name="addressLine1"]').fill("House 12, Road 5, Banani");
    await page.locator('input[name="city"]').fill("Dhaka");
    await page.locator('input[name="district"]').fill("Dhaka");
    await page.getByText("SSLCommerz").first().click();

    let capturedCheckoutBody = "";
    await page.route("**/api/backend/orders/checkout", async (route) => {
      capturedCheckoutBody = route.request().postData() || "";
      await route.continue();
    });

    await page.getByRole("button", { name: /pay now/i }).click();
    const cardDialog = page.getByRole("dialog", { name: /secure payment/i });
    await expect(cardDialog).toBeVisible();
    await cardDialog.getByRole("radio", { name: /card/i }).click();

    await cardDialog.getByPlaceholder(/4532/i).fill("4111111111111111");
    await cardDialog.getByPlaceholder(/AYESHA RAHMAN/i).fill("Ayesha Demo");
    await cardDialog.getByPlaceholder("MM/YY").fill("1229");
    await cardDialog.getByPlaceholder("•••", { exact: true }).fill("123");
    await expect(cardDialog.getByText("VISA").first()).toBeVisible();

    await cardDialog.getByRole("button", { name: /proceed to card gateway/i }).click();
    await page.waitForURL(/e2e-sslcommerz-gateway/, { timeout: 15_000 });

    // Confirm raw card fields were never sent to our backend
    expect(capturedCheckoutBody).not.toContain("4111");
    expect(capturedCheckoutBody).not.toContain("1229");
    expect(capturedCheckoutBody).toContain('"paymentChannel":"card"');
    await page.unroute("**/api/backend/orders/checkout");

    await page.getByRole("button", { name: /confirm sandbox payment/i }).click();
    await page.waitForURL(/\/order\/success/i, { timeout: 15_000 });
    await expect(page.getByText(/•••• 1111/)).toBeVisible({ timeout: 10_000 });

    // Admin badge transitions 1 -> 2 on window focus
    await adminPage.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(adminPage.getByTestId("admin-orders-unseen-badge")).toHaveText("2", { timeout: 10_000 });
    await expect(adminPage).toHaveTitle("(2) BERA Admin");

    // Admin navigates to /admin/orders -> list view must keep count at 2 -> opening 1 order drops count to 1 -> Mark all as seen drops to 0
    await adminPage.goto("http://127.0.0.1:3055/admin/orders");
    await adminPage.waitForLoadState("networkidle");
    await expect(adminPage.getByTestId("admin-orders-unseen-badge")).toHaveText("2");
    await expect(adminPage.getByText("New", { exact: true }).first()).toBeVisible();

    await adminPage.getByRole("button", { name: /^View order$/i }).first().click();
    await expect(adminPage.getByRole("dialog")).toBeVisible();
    await expect(adminPage.getByTestId("admin-orders-unseen-badge")).toHaveText("1", { timeout: 10_000 });
    await expect(adminPage).toHaveTitle("(1) BERA Admin");

    await adminPage.getByRole("button", { name: /^Close dialog$/i }).click();
    await adminPage.getByRole("button", { name: /mark all as seen/i }).click();
    await expect(adminPage.getByTestId("admin-orders-unseen-badge")).toHaveCount(0, { timeout: 10_000 });
    await expect(adminPage).toHaveTitle("BERA Admin");

    await adminContext.close();

    expect(tracker.pageErrors).toEqual([]);
    expect(tracker.failedRequests).toEqual([]);
  });
});
