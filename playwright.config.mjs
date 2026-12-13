import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.mjs",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3055",
    channel: process.platform === "win32" ? "chrome" : undefined,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: [
    {
      command: "node e2e/test-backend.cjs",
      url: "http://127.0.0.1:5055/api/v1/health",
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npx next start -p 3055 -H 127.0.0.1",
      url: "http://127.0.0.1:3055/api/health",
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: "production",
        ALLOW_LOCAL_IMAGE_HOST: "1",
        API_BASE_URL: "http://127.0.0.1:5055/api/v1",
        NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3055",
      },
    },
  ],
});
