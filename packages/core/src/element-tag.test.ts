import { describe, expect, it } from "vitest";
import { detectElementTag } from "./element-tag";

describe("detectElementTag", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube-video"],
    ["https://youtu.be/dQw4w9WgXcQ", "youtube-video"],
    ["https://m.youtube.com/watch?v=dQw4w9WgXcQ", "youtube-video"],
    ["https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", "youtube-video"],
    ["https://vimeo.com/123456789", "vimeo-video"],
    ["https://player.vimeo.com/video/123456789", "vimeo-video"],
    ["https://fast.wistia.com/embed/medias/abc123xyz", "wistia-video"],
    ["https://wi.st/medias/abc123xyz", "wistia-video"],
    ["https://www.twitch.tv/somechannel", "twitch-video"],
    ["https://player.twitch.tv/?video=123", "twitch-video"],
    ["https://example.com/v.mp4", "video"],
  ])("picks the provider element by host for %s", (src, tag) => {
    expect(detectElementTag({ src })).toBe(tag);
  });

  it.each([
    "https://evil.example/?youtube.com",
    "https://evil.example/youtu.be/dQw4w9WgXcQ",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://evil.example/vimeo.com/123",
    "https://evil.example/x/wistia.com/medias/abc123xyz",
    "https://evil.example/x?//twitch.tv/somechannel",
    "javascript://www.youtube.com/%0aalert(1)",
    "ftp://vimeo.com/123456789",
  ])("does not pick a provider element for a host the resolver rejects: %s", (src) => {
    expect(detectElementTag({ src })).toBe("video");
  });
});
