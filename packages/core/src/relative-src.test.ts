import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("media-chrome/dist/media-controller.js", () => ({}));
vi.mock("media-chrome/dist/media-keyboard-shortcuts-dialog.js", () => ({}));
vi.mock("media-chrome/dist/media-control-bar.js", () => ({}));
vi.mock("media-chrome/dist/media-play-button.js", () => ({}));
vi.mock("media-chrome/dist/media-mute-button.js", () => ({}));
vi.mock("media-chrome/dist/media-time-display.js", () => ({}));
vi.mock("media-chrome/dist/media-time-range.js", () => ({}));
vi.mock("media-chrome/dist/media-fullscreen-button.js", () => ({}));
import { definePlayerstackElement, setPluginsForElement } from "./playerstack-element";
import { setProviderImporter } from "./providers";
import { resolveRelativeUrl } from "./safe-html";

setProviderImporter(async (tag) => {
  customElements.define(tag, class extends HTMLElement {});
});
definePlayerstackElement();

function setBase(href: string) {
  const base = document.createElement("base");
  base.href = href;
  document.head.appendChild(base);
}

afterEach(() => {
  document.body.replaceChildren();
  document.head.querySelector("base")?.remove();
  setPluginsForElement([]);
});

describe("resolveRelativeUrl", () => {
  it.each([
    ["/demo/v.mp4", "https://site.test/demo/v.mp4"],
    ["film.mp4", "https://site.test/pages/film.mp4"],
    ["../v.m3u8", "https://site.test/v.m3u8"],
    ["//host.test/v.webm", "https://host.test/v.webm"],
    ["v.MPD?token=a#t=1", "https://site.test/pages/v.MPD?token=a#t=1"],
  ])("resolves %s against the page's <base>", (input, expected) => {
    setBase("https://site.test/pages/");
    expect(resolveRelativeUrl(input)).toBe(expected);
  });

  it.each([
    "foo",
    "youtube/abc12345678",
    "//youtu.be/dQw4w9WgXcQ",
    "javascript:alert(1)//v.mp4",
    "java\tscript:v.mp4",
    "data:video/mp4,v.mp4",
    "file:///tmp/v.mp4",
    "blob:https://site.test/v.mp4",
    "https://example.com/v.mp4",
    "",
  ])("leaves %j as written", (input) => {
    setBase("https://site.test/pages/");
    expect(resolveRelativeUrl(input)).toBe(input);
  });

  it("leaves a relative path as written when the page is not http(s)", () => {
    setBase("file:///tmp/");
    expect(resolveRelativeUrl("film.mp4")).toBe("film.mp4");
  });
});

describe("<player-stack> with relative addresses", () => {
  it("gives plugins and the media element absolute src and poster", async () => {
    setBase("https://site.test/pages/");
    let seen: unknown;
    setPluginsForElement([
      { name: "inspect", init: (ctx) => void (seen = [ctx.config.src, ctx.config.poster]) },
    ]);
    document.body.innerHTML = `<player-stack src="film.mp4" poster="p.jpg"></player-stack>`;
    const video = () => document.querySelector("video");
    await vi.waitFor(() => expect(video()?.getAttribute("src")).toBeTruthy());
    expect(seen).toEqual(["https://site.test/pages/film.mp4", "https://site.test/pages/p.jpg"]);
    expect(video()!.getAttribute("poster")).toBe("https://site.test/pages/p.jpg");

    const element = document.querySelector("player-stack")!;
    element.setAttribute("src", "../next.webm");
    element.setAttribute("poster", "/next.png");
    expect(video()!.getAttribute("src")).toBe("https://site.test/next.webm");
    expect(video()!.getAttribute("poster")).toBe("https://site.test/next.png");
  });

  it("picks the HLS element for a relative playlist", async () => {
    setBase("https://site.test/pages/");
    document.body.innerHTML = `<player-stack src="v.m3u8"></player-stack>`;
    await vi.waitFor(() => expect(document.querySelector("hls-video")).not.toBeNull());
  });
});
