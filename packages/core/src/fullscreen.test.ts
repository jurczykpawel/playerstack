import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("media-chrome/dist/media-controller.js", () => ({}));
vi.mock("media-chrome/dist/media-keyboard-shortcuts-dialog.js", () => ({}));
vi.mock("media-chrome/dist/media-control-bar.js", () => ({}));
vi.mock("media-chrome/dist/media-play-button.js", () => ({}));
vi.mock("media-chrome/dist/media-mute-button.js", () => ({}));
vi.mock("media-chrome/dist/media-time-display.js", () => ({}));
vi.mock("media-chrome/dist/media-time-range.js", () => ({}));
vi.mock("media-chrome/dist/media-fullscreen-button.js", () => ({}));
import { definePlayerstackElement } from "./playerstack-element";

definePlayerstackElement();

type Video = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  Reflect.deleteProperty(Element.prototype, "requestFullscreen");
  Reflect.deleteProperty(Element.prototype, "webkitRequestFullScreen");
  Reflect.deleteProperty(document, "fullscreenEnabled");
  Reflect.deleteProperty(document, "webkitFullscreenEnabled");
});

function stub(target: object, name: string, value: unknown): void {
  Object.defineProperty(target, name, { configurable: true, writable: true, value });
}

/** A mounted player whose <video> offers (or not) the iPhone native fullscreen. */
async function mount({ readyState = 1, native = true } = {}) {
  const player = document.createElement("player-stack");
  player.setAttribute("src", "https://example.com/video.mp4");
  document.body.appendChild(player);
  await vi.waitFor(() => expect(player.querySelector("video")?.getAttribute("src")).toBeTruthy());
  const video = player.querySelector("video") as Video;
  stub(video, "readyState", readyState);
  const enter = vi.fn();
  if (native) stub(video, "webkitEnterFullscreen", enter);
  const play = vi.fn(() => Promise.resolve());
  stub(video, "play", play);
  return { player, video, enter, play };
}

describe("<player-stack> requestFullscreen", () => {
  it("fullscreens the player when the element Fullscreen API is enabled", async () => {
    const request = vi.fn(() => Promise.resolve());
    stub(Element.prototype, "requestFullscreen", request);
    stub(document, "fullscreenEnabled", true);
    const { player, enter } = await mount();
    const options = { navigationUI: "hide" } as const;
    await player.requestFullscreen(options);
    expect(request).toHaveBeenCalledWith(options);
    expect(request.mock.contexts[0]).toBe(player);
    expect(enter).not.toHaveBeenCalled();
  });

  it("uses the prefixed element API where only that one exists", async () => {
    const request = vi.fn();
    stub(Element.prototype, "requestFullscreen", undefined);
    stub(Element.prototype, "webkitRequestFullScreen", request);
    stub(document, "webkitFullscreenEnabled", true);
    const { player, enter } = await mount();
    await player.requestFullscreen();
    expect(request.mock.contexts[0]).toBe(player);
    expect(enter).not.toHaveBeenCalled();
  });

  it("fullscreens the video when element fullscreen is disabled", async () => {
    const request = vi.fn(() => new Promise<void>(() => {}));
    stub(Element.prototype, "requestFullscreen", request);
    const { player, enter } = await mount();
    await player.requestFullscreen();
    expect(enter).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();
  });

  it("fullscreens the video when there is no element Fullscreen API", async () => {
    stub(Element.prototype, "requestFullscreen", undefined);
    const { player, enter } = await mount();
    await player.requestFullscreen();
    expect(enter).toHaveBeenCalledTimes(1);
  });

  it("fullscreens the video when the element request is rejected", async () => {
    stub(Element.prototype, "requestFullscreen", () => Promise.reject(new TypeError("denied")));
    stub(document, "fullscreenEnabled", true);
    const { player, enter } = await mount();
    await player.requestFullscreen();
    expect(enter).toHaveBeenCalledTimes(1);
  });

  it("starts loading first when the video has no metadata yet", async () => {
    const { player, video, enter, play } = await mount({ readyState: 0 });
    await player.requestFullscreen();
    expect(play).toHaveBeenCalledTimes(1);
    expect(enter).not.toHaveBeenCalled();
    video.dispatchEvent(new Event("loadedmetadata"));
    video.dispatchEvent(new Event("loadedmetadata"));
    expect(enter).toHaveBeenCalledTimes(1);
  });

  it("keeps the rejection when the media has no native fullscreen", async () => {
    stub(Element.prototype, "requestFullscreen", () => Promise.reject(new TypeError("denied")));
    stub(document, "fullscreenEnabled", true);
    const { player } = await mount({ native: false });
    await expect(player.requestFullscreen()).rejects.toThrow("denied");
  });

  it("hides the fullscreen button when media-chrome reports it unavailable", async () => {
    await mount();
    expect(document.getElementById("playerstack-defaults")?.textContent).toContain(
      "media-fullscreen-button[mediafullscreenunavailable]{display:none}",
    );
  });
});
