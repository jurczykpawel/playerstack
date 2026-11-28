import { test, expect, type Locator, type Page } from "@playwright/test";
import { open } from "./overlay-helpers";

// Layering, target size, accent contrast and success status of the overlays,
// on the built standalone script.
const shots = process.env.POLISH_SHOTS;
const button = { label: "Offer", url: "https://example.com" };
const endCard = { enabled: true, title: "Next step", button, showReplay: true };
const gateAfter = {
  enabled: true,
  at: "after",
  privacy: { text: "We store your address." },
  marketingConsent: { text: "Send me news.", version: "1" },
};

async function shot(page: Page, name: string) {
  if (!shots) return;
  const project = test.info().project.name;
  await page.screenshot({
    path: `${shots}/${project}-${page.viewportSize()!.width}-${name}.png`,
    clip: (await page.locator("player-stack").boundingBox())!,
  });
}

async function playToEnd(page: Page) {
  await page.locator("video").evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 1)
      await new Promise((done) => v.addEventListener("loadedmetadata", done, { once: true }));
    v.muted = true;
    v.currentTime = v.duration - 0.3;
    await v.play();
  });
}

/** Contrast between the computed text and background colours, as painted. */
const contrast = (target: Locator) =>
  target.evaluate((element) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const paint = canvas.getContext("2d", { willReadFrequently: true })!;
    const luminance = (color: string) => {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = color;
      paint.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const style = getComputedStyle(element);
    const [low, high] = [luminance(style.color), luminance(style.backgroundColor)].sort(
      (a, b) => a - b,
    );
    return (high! + 0.05) / (low! + 0.05);
  });

async function expectTargets(page: Page, selector: string) {
  const targets = page.locator(selector);
  expect(await targets.count()).toBeGreaterThan(0);
  for (const target of await targets.all()) {
    const size = await target.evaluate((el: HTMLElement) => ({
      name: el.className || el.tagName + (el.textContent ?? ""),
      width: el.offsetWidth,
      height: el.offsetHeight,
    }));
    expect(size.height, `${size.name} height`).toBeGreaterThanOrEqual(44);
    expect(size.width, `${size.name} width`).toBeGreaterThanOrEqual(44);
  }
}

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("shows the email form alone, then the end card", async ({ page }) => {
      await open(page, { ctaEnd: endCard, emailGate: gateAfter });
      await playToEnd(page);
      const card = page.locator(".playerstack-cta");
      const gate = page.locator(".playerstack-email-gate");
      await expect(gate).toBeVisible();
      await expect(card).toHaveCount(1);
      await shot(page, "end-gate");
      await expect(card).toBeHidden();
      await expectTargets(
        page,
        ".playerstack-email-gate :is(input[type=email],button,label:has(input))",
      );
      const skip = gate.getByRole("button", { name: "Skip" });
      await expect(skip).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(skip).toHaveCSS("border-top-style", "solid");
      await expect(skip).toHaveCSS("color", "rgb(255, 255, 255)");
      await skip.click();
      await expect(card).toBeVisible();
      await shot(page, "end-card");
      await expectTargets(page, ".playerstack-cta :is(a,button)");
    });

    test("keeps the success status inside the player", async ({ page }) => {
      await open(page, { emailGate: { enabled: true } });
      await page.locator(".playerstack-email-gate input[type=email]").fill("a@example.com");
      await page.locator(".playerstack-email-gate button[type=submit]").click();
      await expect(page.locator(".playerstack-email-gate")).toHaveCount(0);
      const status = page.locator(".playerstack-email-gate-status");
      await expect(status).toHaveText("Thank you. Your email was received.");
      await shot(page, "success");
      expect(
        await status.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + 4));
        }),
      ).toBe(true);
      await expect(status).toHaveCount(0, { timeout: 8000 });
    });

    test("gives intro card and action bar controls a 44px target", async ({ page }) => {
      await open(page, {
        introCard: { enabled: true, title: "Hello", cta: button, dismissible: true },
        actionBar: { enabled: true, title: "Offer", button },
      });
      await shot(page, "intro");
      await expectTargets(page, ".playerstack-intro-card :is(a,button)");
      await page.locator(".playerstack-intro-card-close").click();
      await shot(page, "action-bar");
      await expectTargets(page, ".playerstack-action-bar :is(a,button)");
    });

    test("names the controls with the configured labels", async ({ page }) => {
      await open(page, {
        lang: "pl",
        labels: { play: "odtwórz", seek: "przewijanie", "playback time": "czas odtwarzania" },
      });
      await expect(page.locator("media-play-button")).toHaveAttribute("aria-label", "odtwórz");
      await expect(page.locator("media-time-display")).toHaveAttribute(
        "aria-label",
        "czas odtwarzania",
      );
      await expect(
        page.locator("media-time-range").getByRole("slider", { name: "przewijanie" }),
      ).toHaveCount(1);
      // Strings without a translation stay English.
      await expect(page.locator("media-mute-button")).toHaveAttribute("aria-label", /mute/);
    });

    for (const accent of [undefined, "#e4572e", "#1d4ed8", "#ffe000", "rgb(119, 119, 119)"]) {
      test(`keeps text readable on the accent ${accent ?? "default"}`, async ({ page }) => {
        const controls = accent ? { accent } : undefined;
        await open(page, {
          controls,
          introCard: { enabled: true, badge: "New", cta: button },
          actionBar: { enabled: true, button },
        });
        const intro = page.locator(".playerstack-intro-card-cta");
        expect(await contrast(intro)).toBeGreaterThanOrEqual(4.5);
        if (accent) {
          const badge = page.locator(".playerstack-intro-card-badge");
          expect(await contrast(badge)).toBeGreaterThanOrEqual(4.5);
        } else {
          // Without an accent the badge stays light text on its translucent chip.
          await expect(page.locator(".playerstack-intro-card-badge")).toHaveCSS(
            "color",
            /rgb\(255, 255, 255\)|xyz-d65 0\.95/,
          );
        }
        await shot(page, `accent-intro-${accent?.replace(/\W/g, "") ?? "default"}`);
        expect(
          await contrast(page.locator(".playerstack-action-bar-button")),
        ).toBeGreaterThanOrEqual(4.5);
        await open(page, { controls, ctaEnd: endCard, emailGate: gateAfter });
        await playToEnd(page);
        const submit = page.locator(".playerstack-email-gate button[type=submit]");
        await expect(submit).toBeVisible();
        expect(await contrast(submit)).toBeGreaterThanOrEqual(4.5);
        await shot(page, `accent-gate-${accent?.replace(/\W/g, "") ?? "default"}`);
        await page.getByRole("button", { name: "Skip" }).click();
        expect(await contrast(page.locator(".playerstack-cta-button"))).toBeGreaterThanOrEqual(4.5);
      });
    }
  });
}
