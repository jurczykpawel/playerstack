import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fulfillMp4 } from "./media";

// Serves the built standalone script and the demo video; nothing leaves the machine.
export const origin = "http://127.0.0.1:15185";
const dist = process.env.PLAYERSTACK_DIST || resolve("packages/embed/dist");

export async function open(page: Page, config: Record<string, unknown>) {
  await page.context().route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.fulfill({ body: "external", contentType: "text/html" });
    if (url.pathname === "/demo.mp4") return fulfillMp4(route);
    if (url.pathname.startsWith("/assets/")) {
      return route.fulfill({
        body: readFileSync(resolve(dist, url.pathname.split("/").pop()!)),
        contentType: "application/javascript",
      });
    }
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><html lang="en"><meta charset="utf-8"><style>body{margin:16px}player-stack{max-width:720px;margin:0 auto}.spacer{height:2000px}</style><player-stack src="${origin}/demo.mp4" data-config='${JSON.stringify(config)}'></player-stack><div class="spacer"></div><script src="/assets/playerstack.min.js"></script></html>`,
    });
  });
  await page.goto(origin);
  await expect(page.locator("media-fullscreen-button")).toBeVisible();
}

export const fullscreenTag = (page: Page) =>
  page.evaluate(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element };
    return (doc.fullscreenElement ?? doc.webkitFullscreenElement)?.tagName ?? null;
  });

export async function enter(page: Page) {
  await page.locator("media-fullscreen-button").click({ timeout: 5000 });
  await expect.poll(() => fullscreenTag(page)).not.toBeNull();
}
