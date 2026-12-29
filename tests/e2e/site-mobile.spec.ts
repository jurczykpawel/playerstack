import { test, expect, type Page } from "@playwright/test";
import { readFileSync, existsSync, statSync, readdirSync } from "fs";
import { join, extname } from "path";

// Serves the built site (apps/docs/dist) from a fake origin and checks that no page scrolls
// sideways on a phone, and that the home page asks for no tracker and no film on its own.
// Run `bun run --cwd apps/docs build` and `bun scripts/merge-home.ts` first (CI does).
const DIST = join(__dirname, "../../apps/docs/dist");
const ORIGIN = "https://site.test";

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
  ".txt": "text/plain",
  ".webp": "image/webp",
};

// Every built HTML page, as a URL path ("/", "/docs/api/" and "/404.html").
function pagesIn(dir: string, prefix = "/"): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return pagesIn(join(dir, entry.name), `${prefix}${entry.name}/`);
    if (entry.name === "404.html") return [`${prefix}404.html`];
    return entry.name === "index.html" ? [prefix] : [];
  });
}

const PAGES = existsSync(DIST) ? pagesIn(DIST) : [];
const WIDTHS = [320, 375];
const FONTS = ["default", "wide fallback"] as const;
const WIDE_FALLBACK = `
  html, body, h1, h2, h3, h4, h5, h6, p, li, a {
    font-family: "DejaVu Sans", Verdana, sans-serif !important;
  }
`;

test.skip(!existsSync(join(DIST, "index.html")), "docs site not built");
test("the docs site has pages to check", () => {
  expect(PAGES.length).toBeGreaterThan(5);
});

// Without 404.html, Cloudflare Pages answers unknown paths with the home page and 200.
test("unknown addresses get their own page, kept out of search engines", () => {
  const html = readFileSync(join(DIST, "404.html"), "utf8");
  expect(html).toMatch(/<meta name="robots" content="noindex[,"]/);
  expect(html).not.toContain('rel="canonical"');
});

async function serveDist(page: Page) {
  await page.route(`${ORIGIN}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    let file = join(DIST, decodeURIComponent(pathname));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    // as on Cloudflare Pages: /pl is pl.html
    if (!existsSync(file)) file = `${join(DIST, pathname)}.html`;
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({
      body: readFileSync(file),
      contentType: TYPES[extname(file)] ?? "application/octet-stream",
    });
  });
  // Anything off-origin (fonts, hosted script, video) is not part of the layout check.
  await page.route(/^https?:\/\/(?!site\.test)/, (route) => route.abort());
}

for (const width of WIDTHS) {
  for (const font of FONTS) {
    for (const path of PAGES) {
      test(`no horizontal overflow at ${width}px (${font}): ${path}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 812 });
        await serveDist(page);
        await page.goto(`${ORIGIN}${path}`, { waitUntil: "load" });
        if (font === "wide fallback") await page.addStyleTag({ content: WIDE_FALLBACK });
        await page.evaluate(() => document.fonts.ready);

        const { scrollWidth, clientWidth, offenders } = await page.evaluate(() => {
          const root = document.documentElement;
          const wide = [...document.body.querySelectorAll<HTMLElement>("*")]
            .flatMap((el) => {
              let right = el.getBoundingClientRect().right;
              for (const node of el.childNodes) {
                if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
                const range = document.createRange();
                range.selectNodeContents(node);
                right = Math.max(right, range.getBoundingClientRect().right);
              }
              return right > root.clientWidth + 1
                ? [
                    `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} (right: ${right.toFixed(1)}px)`,
                  ]
                : [];
            })
            .slice(0, 8);
          return { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth, offenders: wide };
        });

        expect(
          scrollWidth,
          `elements past the right edge: ${offenders.join(", ")}`,
        ).toBeLessThanOrEqual(clientWidth);
      });
    }
  }
}

// Everything that needs consent. Umami (stats.techskills.academy) sets no cookie and runs without it.
const TRACKERS =
  /googletagmanager\.com|google-analytics\.com|t\.techskills\.academy|facebook\.(com|net)/;

// Blocks a deploy that would load these before consent or the film before a click.
for (const path of ["/", "/pl"]) {
  test(`no tracker and no film before consent and a click: ${path}`, async ({ page }) => {
    test.setTimeout(60_000);
    // the consent manager stays silent for automated browsers; a visitor's browser is not one
    await page.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }),
    );
    const asked: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (TRACKERS.test(url.host)) asked.push(url.host);
      if (url.pathname.endsWith("/demo.mp4")) asked.push("demo.mp4");
    });
    await serveDist(page);
    await page.goto(`${ORIGIN}${path}`, { waitUntil: "load" });
    const banner = page.locator("#cc-main .cm");
    await expect(banner).toBeVisible({ timeout: 20_000 });
    const player = page.locator(".slot__layer.is-ready");
    await expect(player).toHaveCount(1);
    const sections = await page.locator("[data-section]").count();
    expect(sections).toBeGreaterThan(5);
    for (let i = 0; i < sections; i++) {
      await page
        .locator("[data-section]")
        .nth(i)
        .evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.waitForTimeout(250);
    }
    await page
      .locator('[data-step="1"]')
      .evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    // a player further down may be ready too: take the first one, the demo scrolled into view
    const play = player.locator(".playerstack-thumb-play").first();
    await expect(play).toBeVisible();
    expect(asked).toEqual([]);

    // the same listener does see both once the visitor asks for them
    await play.click();
    await expect.poll(() => asked).toContain("demo.mp4");
    await banner.locator('[data-role="all"]').click();
    await expect.poll(() => asked).toContain("www.googletagmanager.com");
  });
}
