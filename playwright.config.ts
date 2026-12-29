import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3193";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 30000 },
  use: { baseURL },
  webServer: {
    command: "corepack pnpm --filter web exec next dev --webpack -H 127.0.0.1 -p 3193",
    url: baseURL,
    env: {
      KURMA_LOCAL: "1",
      KURMA_TEST_DB: "1",
      KURMA_DIST_DIR: ".next/e2e",
      ENABLE_MODEL: "0",
      ENABLE_VOICE: "0",
      ENABLE_SANDBOX: "0",
    },
    timeout: 120000,
  },
});
