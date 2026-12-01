import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1, // tests share one database
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/api/health",
    // If a dev server is already running WITHOUT this env var, sign-in rate limits may trip.
    // Stop it first, or put DISABLE_AUTH_RATE_LIMIT=true in your .env.
    reuseExistingServer: true,
    timeout: 120_000,
    env: { DISABLE_AUTH_RATE_LIMIT: "true" },
  },
});
