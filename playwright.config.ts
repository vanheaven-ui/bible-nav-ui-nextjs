import { defineConfig, devices } from "@playwright/test";

// Dummy values so `next build`/`next start` never touch real services.
// These are inherited by the webServer process tree (build + start).
const E2E_ENV = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  DIRECT_URL: "postgresql://user:pass@localhost:5432/db",
  AUTH_SECRET: "e2e-dummy-secret-not-real",
  NEXTAUTH_SECRET: "e2e-dummy-secret-not-real",
  NEXTAUTH_URL: "http://localhost:3000",
  GOOGLE_CLIENT_ID: "e2e-dummy",
  GOOGLE_CLIENT_SECRET: "e2e-dummy",
  GEMINI_API_KEY: "e2e-dummy",
};

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Builds and starts the production server with the Bible upstream mocked
    // (e2e/mock-upstream.cjs patches server-side fetch; see the file).
    command: "node e2e/run-server.mjs",
    url: "http://localhost:3000",
    reuseExistingServer: false,
    timeout: 300_000,
    env: E2E_ENV,
  },
});
