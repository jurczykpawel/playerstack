import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: [
    "overlay-focus.spec.ts",
    "fullscreen-overlays.spec.ts",
    "watermark-move.spec.ts",
    "timed-overlays.spec.ts",
    "overlay-polish.spec.ts",
  ],
  workers: 1,
  retries: 0,
  reporter: "list",
  outputDir: `${process.env.TMPDIR || "/tmp"}/playerstack-overlay-results`,
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
