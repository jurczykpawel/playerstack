---
layout: ../../../layouts/Docs.astro
title: sources — Playerstack
description: Auto-detect YouTube, Vimeo, Wistia, Twitch, Bunny, MP4, HLS and WebM from a single src URL.
---

# sources

> Package: `@playerstack/plugin-sources` ([source](https://github.com/jurczykpawel/playerstack/tree/main/packages/plugin-sources)), not published to npm yet

Auto-detects the source type from a single `src` URL, validates it, and lets the core element pick the right inner media element (native `<video>` for MP4/WebM, `<youtube-video>`, `<vimeo-video>`, `<wistia-video>`, `<twitch-video>`, or `<hls-video>`). Paste one of the URLs listed below; other pages (for example a watch page of another video site) are rejected.

## Quickstart

```html
<player-stack src="https://youtu.be/dQw4w9WgXcQ"></player-stack>
<player-stack src="https://www.youtube.com/watch?v=dQw4w9WgXcQ"></player-stack>
<player-stack src="https://vimeo.com/123456789"></player-stack>
<player-stack src="https://example.com/video.mp4"></player-stack>
<player-stack src="https://example.com/playlist.m3u8"></player-stack>
```

## Supported formats

| Source  | URL patterns                                                                                                                                                      |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| YouTube | `youtu.be/ID`, `youtube.com/watch?v=ID`, `/embed/ID`, `/shorts/ID`, `/v/ID`; also on `m.youtube.com` and `youtube-nocookie.com`                                   |
| Vimeo   | `vimeo.com/ID`, `vimeo.com/ID/HASH` (private), `player.vimeo.com/video/ID`                                                                                        |
| Wistia  | `ACCOUNT.wistia.com/medias/ID`, `fast.wistia.com/embed/iframe/ID`, `fast.wistia.com/embed/medias/ID`, `wi.st/medias/ID`                                           |
| Twitch  | `twitch.tv/videos/ID`, `twitch.tv/CHANNEL` (without a trailing slash)                                                                                             |
| Bunny   | a `*.b-cdn.net` file: the HLS playlist (`.m3u8`) or MP4 URL                                                                                                       |
| MP4     | any `http(s)://…/*.mp4`                                                                                                                                           |
| HLS     | any `http(s)://…/*.m3u8`                                                                                                                                          |
| WebM    | any `http(s)://…/*.webm`                                                                                                                                          |
| DASH    | `*.mpd` is accepted, but goes to a native `<video>`: the player has no DASH engine, so it plays only where the browser itself does (Chromium does not say it can) |

A file on your own site can be written relative to the page (`film.mp4`, `/video/film.mp4`, `../v.m3u8`, `//cdn.example.com/v.webm`); it resolves like any link, `<base href>` included, and needs a `.mp4`, `.m3u8`, `.webm` or `.mpd` extension.

Extension matching is case-insensitive. Both `http:` and `https:` are accepted (an `https:` page may block an `http:` video as mixed content); other schemes such as `data:` or `file:` are rejected. A rejected source logs an error and dispatches `playerstack:error` when the player starts.

**Bunny Stream.** Use the "HLS playlist URL" (or an MP4 URL) from the video's page in the Bunny dashboard. The iframe embed (`iframe.mediadelivery.net/embed/…`) is rejected.

**Twitch.** Twitch requires the domain of the embedding page. The current host name is sent automatically; if the player itself sits inside another site's frame, list the extra domains:

```html
<player-stack
  src="https://www.twitch.tv/videos/123456789"
  data-config='{ "twitch": { "parent": ["example.com"] } }'
></player-stack>
```

Twitch clips (`clips.twitch.tv/…`, `twitch.tv/CHANNEL/clip/…`) and `player.twitch.tv/?channel=…` are not supported: they do not play.

## Config

This plugin reads `config.src`, validates it, and sets it on the inner media element. No additional config slice.

## HLS starting quality

By default hls.js picks the first quality level itself. `config.hls` passes options to hls.js, which loads these streams; the object is read once, when the `<hls-video>` element is created.

```html
<player-stack
  src="https://example.com/playlist.m3u8"
  data-config='{ "hls": { "abrEwmaDefaultEstimate": 1200000 } }'
></player-stack>
```

- `abrEwmaDefaultEstimate` (bits per second) is the assumed bandwidth before the first segment: hls.js starts with a level that fits it, then adapts as usual. About `1200000` starts a typical ladder around 480p.
- `startLevel` selects the first level by index, ordered by bitrate (`0` is the lowest). The resolution behind an index depends on the stream.
- Other [hls.js options](https://github.com/video-dev/hls.js/blob/master/docs/API.md#fine-tuning) with number or boolean values are passed unchanged; options with string or object values (for example `workerPath`, `drmSystems`) are ignored. `capLevelToPlayerSize` limits quality for the whole playback, not only the start.

Safari and every iOS browser (Apple WebKit) play HLS natively: without `config.hls` the player uses a native `<video>` there and never downloads `playerstack-hls.js` (about 166 KB gzip). Setting `config.hls` (even `{}`) keeps hls.js on those browsers too, so the options apply everywhere. Chrome, Edge and Firefox always use hls.js.

## Programmatic resolver

The parser is exported standalone:

```ts
import { resolveSource } from "@playerstack/plugin-sources";

const result = resolveSource("https://youtu.be/dQw4w9WgXcQ");
// { type: "youtube", id: "dQw4w9WgXcQ" }
```

Useful for server-side rendering where you want to pre-resolve the source type.
