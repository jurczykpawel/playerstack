import { defineConfig, devices } from "@playwright/test";
const iphone = devices["iPhone 13"];
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "fullscreen-native.spec.ts",
  workers: 1,
  retries: 0,
  reporter: "list",
  outputDir: `${process.env.TMPDIR || "/tmp"}/playerstack-fullscreen-results`,
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "ios-safari", use: { ...iphone } },
    {
      name: "ios-chrome",
      use: {
        ...iphone,
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
      },
    },
  ],
});
