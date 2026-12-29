---
layout: ../../../layouts/Docs.astro
title: branded-thumb — Playerstack
description: Custom poster + click-to-load. No third-party cookies until interaction.
---

# branded-thumb

> Package: `@playerstack/plugin-branded-thumb` ([source](https://github.com/jurczykpawel/playerstack/tree/main/packages/plugin-branded-thumb)), not published to npm yet

Renders a custom poster overlay with an accessible play button. Optional `clickToLoad` mode defers the underlying iframe until the user clicks — eliminating third-party cookies and dramatically improving Largest Contentful Paint.

## Quickstart

```html
<player-stack
  src="https://youtu.be/dQw4w9WgXcQ"
  poster="https://cdn.example.com/poster.webp"
  data-config='{"brandedThumb":{"enabled":true,"clickToLoad":true,"playButtonStyle":"box"}}'
>
</player-stack>
```

## Config

`config.brandedThumb`:

| Field             | Type                             | Default        | Description                                                                                 |
| ----------------- | -------------------------------- | -------------- | ------------------------------------------------------------------------------------------- |
| `enabled`         | boolean                          | `false`        | Plugin is a no-op unless `true`                                                             |
| `playButtonStyle` | `"minimal" \| "box" \| "circle"` | `"circle"`     | Visual style of the play button (CSS hook via `data-style`)                                 |
| `clickToLoad`     | boolean                          | `false`        | Defer iframe load until click (LCP + GDPR)                                                  |
| `transparent`     | boolean                          | `false`        | No poster image, only a light dim: what is underneath (for example a preview) stays visible |
| `unmuteOnPlay`    | boolean                          | `false`        | Unmute on click                                                                             |
| `restartOnPlay`   | boolean                          | `false`        | Start from 0:00 on click                                                                    |
| `playLabel`       | string                           | `"Play video"` | Accessible name of the play button                                                          |

## Why clickToLoad

YouTube and Vimeo iframes fetch tracking cookies as soon as they load — even before the user plays anything. With `clickToLoad: true`:

- **The video provider is not contacted** until the user clicks, so its iframe sets no cookies before that. Whether your page needs a consent prompt depends on everything else it loads and on your legal assessment.
- **Better Largest Contentful Paint** — about 200 KB of YouTube/Vimeo JS is deferred.
- **Cleaner privacy story** — perfect for compliance-focused brands.

**The poster is a request too.** `clickToLoad` holds back the video provider, not the `poster` image: the browser fetches the poster when the thumbnail comes into view (it uses `loading="lazy"`). A poster from `i.ytimg.com` (YouTube's thumbnail CDN) therefore sends the visitor's IP address and your site's address (`Referer`, by default the origin) to Google before any click. For full privacy, serve your own poster from your domain or CDN (for example a frame exported from the video), and give it the same aspect ratio as the player.

One click both loads the video and starts it (if the browser refuses to start it, the viewer presses play).

## How it works

When `clickToLoad: true`:

1. The `sources` plugin sees the flag and skips setting `src` on the inner media element, so the YouTube/Vimeo iframe (or the `<video>` request) is never made
2. The plugin mounts an overlay with the poster and play button
3. On click, the plugin sets the `src` attribute (the inner element loads), calls `play()` synchronously to preserve the user-gesture for autoplay policy, removes the overlay, and emits `thumb:click`

With the standalone script, the YouTube, Vimeo, HLS, Wistia or Twitch provider file downloads in parallel with the thumbnail instead of before it, so the poster and play button appear without waiting for it. A click before the provider arrives starts playback as soon as it loads. If the provider fails to load, the thumbnail is removed and the element dispatches `playerstack:error`.

## Events

| Name          | Payload     | When                    |
| ------------- | ----------- | ----------------------- |
| `thumb:click` | `undefined` | User clicks the overlay |

Track it via the event bus:

```ts
ctx.events.on("thumb:click", () => {
  // analytics / consent prompt / etc.
});
```
