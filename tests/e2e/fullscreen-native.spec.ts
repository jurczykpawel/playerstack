import { test, expect, type Page } from "@playwright/test";
import { enter, fullscreenTag, open } from "./overlay-helpers";
import { SOURCES, openEmbed } from "./standalone-helpers";

// iPhones without element fullscreen: the button must open the video's own fullscreen.
// WebKit's iPhone profiles (isMobile) report no element Fullscreen API, like those phones.
declare global {
  interface Window {
    nativeFullscreen: { tag: string; readyState: number }[];
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.nativeFullscreen = [];
    Object.assign(HTMLVideoElement.prototype, {
      webkitEnterFullscreen(this: HTMLVideoElement) {
        window.nativeFullscreen.push({ tag: this.tagName, readyState: this.readyState });
      },
    });
  });
});

const calls = (page: Page) => page.evaluate(() => window.nativeFullscreen);
const metadata = (page: Page) =>
  expect
    .poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => v.readyState))
    .toBeGreaterThan(0);
const press = (page: Page) => page.locator("media-fullscreen-button").click();

test.describe("iPhone", () => {
  test.skip(({ isMobile, browserName }) => !isMobile || browserName !== "webkit", "iPhone only");

  test("the button opens the native video fullscreen", async ({ page }) => {
    await open(page, {});
    await metadata(page);
    await press(page);
    await expect.poll(() => calls(page)).toHaveLength(1);
    expect((await calls(page))[0]!.tag).toBe("VIDEO");
  });

  test("before any metadata the button loads the video, then opens fullscreen", async ({
    page,
  }) => {
    await open(page, { preload: "none" });
    await page.locator("video").evaluate((v: HTMLVideoElement) => (v.muted = true));
    expect(await page.locator("video").evaluate((v: HTMLVideoElement) => v.readyState)).toBe(0);
    await press(page);
    await expect.poll(() => calls(page)).toHaveLength(1);
    expect((await calls(page))[0]!.readyState).toBeGreaterThan(0);
  });
});

test("a rejected element request falls back to the video", async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", "native video fullscreen is WebKit");
  await page.addInitScript(() => {
    Object.defineProperty(document, "fullscreenEnabled", { get: () => true });
    Element.prototype.requestFullscreen = () => Promise.reject(new TypeError("denied"));
  });
  await open(page, {});
  await metadata(page);
  await press(page);
  await expect.poll(() => calls(page)).toHaveLength(1);
});

// YouTube, Vimeo and Wistia elements have no native fullscreen of their own.
test("media without any fullscreen on such a phone has no dead button", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["fullscreenEnabled", "webkitFullscreenEnabled"])
      Object.defineProperty(document, name, { get: () => undefined });
  });
  await page.route("**/*", (route) => route.abort());
  await openEmbed(page, SOURCES.youtube);
  await expect(page.locator("media-play-button")).toBeVisible();
  const button = page.locator("media-fullscreen-button");
  await expect(button).toHaveAttribute("mediafullscreenunavailable", "unsupported");
  await expect(button).toBeHidden();
});

test("desktop still makes <player-stack> fullscreen", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop only");
  await open(page, {});
  await enter(page);
  expect(await fullscreenTag(page)).toBe("PLAYER-STACK");
  expect(await calls(page)).toEqual([]);
});
