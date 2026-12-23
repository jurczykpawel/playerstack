import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fulfillMp4 } from "./media";

const ORIGIN = "https://ps.test";
const dist = process.env.PLAYERSTACK_DIST || resolve("packages/embed/dist");

test.skip(!existsSync(resolve(dist, "playerstack.min.js")), "standalone bundle not built");

async function open(page: Page, head: string, attrs: string) {
  const posted: Record<string, string> = {};
  await page.route(`${ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/demo.mp4")) return fulfillMp4(route);
    if (pathname.startsWith("/assets/"))
      return route.fulfill({
        body: readFileSync(resolve(dist, pathname.slice("/assets/".length))),
        contentType: "application/javascript",
      });
    if (pathname === "/challenge")
      return route.fulfill({
        json: {
          nonce: "test-nonce",
          altcha: {
            algorithm: "SHA-256",
            challenge: "590c9f8430c7435807df8ba9a476e3f1295d46ef210f6efae2043a4c085a569e",
            salt: "test",
            signature: "test",
            maxnumber: 0,
          },
        },
      });
    if (route.request().method() === "POST") {
      posted[pathname] ??= JSON.parse(route.request().postData()!).src;
      return route.fulfill({ status: 204 });
    }
    if (pathname !== "/site/index.html") return route.fulfill({ status: 404 });
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><meta charset="utf-8">${head}</head><body>
        <player-stack ${attrs} style="display:block;width:640px;height:360px"></player-stack>
        <script src="/assets/playerstack.min.js"></script></body></html>`,
    });
  });
  await page.goto(`${ORIGIN}/site/index.html`);
  return posted;
}

async function expectPlaying(page: Page, src: string) {
  const video = page.locator("player-stack video");
  await expect(video).toHaveAttribute("src", src);
  await video.evaluate((v: HTMLVideoElement) => {
    v.muted = true;
    return v.play();
  });
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0);
}

test("plays a file that lies next to the page", async ({ page }) => {
  await open(page, "", 'src="demo.mp4"');
  await expectPlaying(page, `${ORIGIN}/site/demo.mp4`);
});

test("follows <base href> and keeps tokens out of analytics and email-gate", async ({ page }) => {
  const config = {
    analytics: { enabled: true, endpoint: `${ORIGIN}/events` },
    emailGate: {
      enabled: true,
      at: "before",
      remember: false,
      challengeUrl: `${ORIGIN}/challenge`,
      webhookUrl: `${ORIGIN}/lead`,
    },
  };
  const posted = await open(
    page,
    '<base href="/media/">',
    `src="demo.mp4?token=secret" data-config='${JSON.stringify(config)}'`,
  );
  const gate = page.locator(".playerstack-email-gate");
  await gate.locator("input[type=email]").fill("viewer@example.com");
  await gate.locator("button[type=submit]").click();
  await expect(gate).toBeHidden();
  await expectPlaying(page, `${ORIGIN}/media/demo.mp4?token=secret`);
  await expect
    .poll(() => posted)
    .toEqual({
      "/lead": `${ORIGIN}/media/demo.mp4`,
      "/events": `${ORIGIN}/media/demo.mp4`,
    });
});
