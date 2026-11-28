import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("media-chrome/dist/media-controller.js", () => ({}));
vi.mock("media-chrome/dist/media-keyboard-shortcuts-dialog.js", () => ({}));
vi.mock("media-chrome/dist/media-control-bar.js", () => ({}));
vi.mock("media-chrome/dist/media-play-button.js", () => ({}));
vi.mock("media-chrome/dist/media-mute-button.js", () => ({}));
vi.mock("media-chrome/dist/media-time-display.js", () => ({}));
vi.mock("media-chrome/dist/media-time-range.js", () => ({}));
vi.mock("media-chrome/dist/media-fullscreen-button.js", () => ({}));
import { setLanguage, t } from "media-chrome/dist/utils/i18n.js";
import { definePlayerstackElement } from "./playerstack-element";

definePlayerstackElement();
afterEach(() => {
  document.body.replaceChildren();
  setLanguage("en");
});

async function mount(data: Record<string, unknown>) {
  document.body.innerHTML = `<player-stack src="https://example.com/v.mp4" data-config='${JSON.stringify(data)}'></player-stack>`;
  await vi.waitFor(() => expect(document.querySelector("video")?.hasAttribute("src")).toBe(true));
  return document.querySelector("media-controller")!;
}

describe("config.lang and config.labels", () => {
  it("registers the labels and sets the controller language", async () => {
    const controller = await mount({ lang: "pl", labels: { Play: "Odtwórz" } });
    expect(controller.getAttribute("lang")).toBe("pl");
    // The mocked controller does not select the language itself.
    setLanguage("pl");
    expect(t("Play")).toBe("Odtwórz");
    expect(t("Pause")).toBe("Pause");
  });

  it("keeps only plain-text labels", async () => {
    await mount({ lang: "pl", labels: { Play: "<b>Odtwórz</b>", Pause: 5, Mute: "Wycisz" } });
    setLanguage("pl");
    expect(t("Play")).toBe("Play");
    expect(t("Pause")).toBe("Pause");
    expect(t("Mute")).toBe("Wycisz");
  });

  it("sets a language without labels", async () => {
    expect((await mount({ lang: "de" })).getAttribute("lang")).toBe("de");
  });

  it("changes nothing without lang", async () => {
    const controller = await mount({ labels: { Play: "Odtwórz" } });
    expect(controller.hasAttribute("lang")).toBe(false);
    expect(t("Play")).toBe("Play");
  });
});
