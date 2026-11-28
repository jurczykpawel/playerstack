/** The fullscreen of the video itself: the only one on iPhones without element fullscreen. */
export type NativeFullscreenMedia = HTMLMediaElement & { webkitEnterFullscreen?: () => void };

export function enterNativeFullscreen(video: NativeFullscreenMedia): void | Promise<void> {
  if (video.readyState) return video.webkitEnterFullscreen!();
  // iOS throws until the metadata is there: start loading and enter then.
  video.addEventListener("loadedmetadata", () => video.webkitEnterFullscreen!(), { once: true });
  return video.play();
}
