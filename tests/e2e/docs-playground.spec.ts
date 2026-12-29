import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync, statSync } from "fs";
import { extname, join } from "path";
import { fulfillMp4 } from "./media";

// Serves the built docs site from a fake origin and walks every /playground preset.
// Build the standalone bundle, copy it to the docs and build them first (CI does).
const DIST = join(__dirname, "../../apps/docs/dist");
const ORIGIN = "https://site.test";
const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

test.skip(!existsSync(join(DIST, "playground/index.html")), "docs site not built");

async function openPlayground(page: Page) {
  const offOrigin: string[] = [];
  // YouTube and Vimeo presets stay offline.
  await page.route(/^https?:\/\/(?!site\.test)/, (route) => {
    offOrigin.push(route.request().url());
    return route.abort();
  });
  await page.route(`${ORIGIN}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/demo.mp4") return fulfillMp4(route);
    let file = join(DIST, pathname);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({
      body: readFileSync(file),
      contentType: TYPES[extname(file)] ?? "application/octet-stream",
    });
  });
  await page.goto(`${ORIGIN}/playground/`);
  return offOrigin;
}

interface Timed {
  chapters?: { points: { time: number }[] };
  actionBar?: { showAt: number };
}

test("MP4 presets play the sample hosted with the docs, within its length", async ({ page }) => {
  const offOrigin = await openPlayground(page);
  const presets = page.locator("#presets button");
  const times: { preset: string; time: number }[] = [];
  let duration = 0;
  let samples = 0;
  for (const button of await presets.all()) {
    await button.click();
    const preset = (await button.getAttribute("data-preset"))!;
    const src = await page.locator("#cfg-src").inputValue();
    const config: Timed = JSON.parse(
      (await page.locator("#preview-host player-stack").getAttribute("data-config")) ?? "{}",
    );
    for (const point of config.chapters?.points ?? []) times.push({ preset, time: point.time });
    if (config.actionBar) times.push({ preset, time: config.actionBar.showAt });
    if (/youtu|vimeo/.test(src)) continue;
    samples++;
    expect(src, preset).toBe(`${ORIGIN}/demo.mp4`);
    expect(await page.locator("#cfg-poster").inputValue(), preset).toBe(
      `${ORIGIN}/demo-poster.webp`,
    );
    // The snippet is copied to other sites, so its URLs are absolute.
    await expect(page.locator("#snippet")).toContainText(`src="${ORIGIN}/demo.mp4"`);
    // Click-to-load presets request nothing before the click.
    if (await page.locator("#cfg-clicktoload").isChecked()) continue;
    const video = page.locator("#preview-host video");
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { message: preset })
      .toBeGreaterThan(0);
    duration = await video.evaluate((v: HTMLVideoElement) => v.duration);
  }
  expect(samples).toBeGreaterThan(10);
  expect(duration).toBeGreaterThan(0);
  expect(times.filter(({ time }) => time >= duration)).toEqual([]);
  expect(offOrigin.filter((url) => url.includes("w3.org"))).toEqual([]);
});

/** What a page that pastes the snippet gets: the attributes of its <player-stack>. */
function pasted(page: Page) {
  return page.evaluate(() => {
    const code = document.querySelector("#snippet code")!.textContent!;
    const el = new DOMParser().parseFromString(code, "text/html").querySelector("player-stack")!;
    return {
      title: el.getAttribute("title"),
      config: el.getAttribute("data-config"),
      preview: document.querySelector("#preview-host player-stack")!.getAttribute("data-config"),
    };
  });
}

test("every preset gives a pasteable snippet and keeps its settings after a form edit", async ({
  page,
}) => {
  await openPlayground(page);
  const presets = await page.locator("#presets button").all();
  expect(presets).toHaveLength(20);
  const text = `It's "new" & <free> &amp;`;
  for (const button of presets) {
    await button.click();
    const preset = (await button.getAttribute("data-preset"))!;
    const before = JSON.parse((await pasted(page)).config!);
    await page.locator("#cfg-title").fill(text);
    await page.locator("#cfg-ctatitle").fill(text);
    const after = await pasted(page);
    expect(after.title, preset).toBe(text);
    expect(after.config, preset).toBe(after.preview);
    const config = JSON.parse(after.config!);
    expect(config.ctaEnd.title, preset).toBe(text);
    expect(Object.keys(config), preset).toEqual(expect.arrayContaining(Object.keys(before)));
  }
});

test("the click-to-load checkbox wins over the preset", async ({ page }) => {
  await openPlayground(page);
  const thumb = async () => JSON.parse((await pasted(page)).config!).brandedThumb;
  await page.locator('[data-preset="autopreview"]').click();
  await page.locator("#cfg-clicktoload").check();
  expect((await thumb()).clickToLoad).toBe(true);
  await page.locator("#cfg-clicktoload").uncheck();
  expect((await thumb()).clickToLoad).toBe(false);
});

test("the logo preset shows a linked image", async ({ page }) => {
  await openPlayground(page);
  await page.locator('[data-preset="watermark"]').click();
  const link = page.locator("#preview-host a.playerstack-watermark");
  await expect(link).toHaveAttribute("href", /^https:/);
  await expect
    .poll(() => link.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});
