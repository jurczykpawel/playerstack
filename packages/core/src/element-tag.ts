import type { PlayerstackConfig } from "./config";
import type { MediaElementTag } from "./providers";
import { isSafeHttpUrl } from "./safe-html";

/**
 * Heuristic source-type detection from `config.src`. Safari and iOS play HLS
 * natively, so native `<video>` there skips downloading hls.js unless
 * `config.hls` asks for hls.js options. Chrome also reports native HLS but
 * keeps hls.js (vendor check).
 */
export function detectElementTag({ src, hls }: PlayerstackConfig): MediaElementTag {
  if (!src) return "video";
  // Same hosts as the sources plugin's parsers, read from the parsed URL.
  const url = isSafeHttpUrl(src) && new URL(src);
  const at = url ? url.hostname + url.pathname : "";
  if (/^((www|m)\.)?youtube\.com\/|^youtu\.be\/|^(www\.)?youtube-nocookie\.com\//.test(at))
    return "youtube-video";
  if (/^((www|player)\.)?vimeo\.com\//.test(at)) return "vimeo-video";
  if (/(^|\.)wistia\.com\/(medias|embed)\/|^wi\.st\/(medias|embed)\//.test(at))
    return "wistia-video";
  if (/^((www|go|player)\.)?twitch\.tv\//.test(at)) return "twitch-video";
  if (/\.m3u8(\?|$)/i.test(src))
    return hls ||
      !/^Apple/.test(navigator.vendor) ||
      !document.createElement("video").canPlayType("application/vnd.apple.mpegurl")
      ? "hls-video"
      : "video";
  return "video";
}
