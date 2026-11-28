# @playerstack/plugin-branded-thumb

Custom poster overlay with an accessible play button. Optional `clickToLoad` mode defers the underlying iframe load until the user clicks, eliminating third-party cookies (LCP + GDPR). Part of [Playerstack](https://github.com/jurczykpawel/playerstack).

Included in the standalone [`playerstack`](https://playerstack.techskills.academy/playerstack.min.js) bundle.

## Install

This plugin is included in the standalone script, so there is nothing to install:

```html
<script
  src="https://playerstack.techskills.academy/playerstack.min.js"
  defer
></script>
```

The `@playerstack/*` packages are not published to npm yet; to compose your own bundle, build it from this repository.

## Use

```ts
import { Playerstack } from "@playerstack/core";
import { brandedThumbPlugin } from "@playerstack/plugin-branded-thumb";

Playerstack.use(brandedThumbPlugin).define();
```

```html
<player-stack
  src="https://youtu.be/dQw4w9WgXcQ"
  poster="https://cdn.example.com/poster.webp"
  data-config='{"brandedThumb":{"enabled":true,"clickToLoad":true,"playButtonStyle":"box"}}'
>
</player-stack>
```

The thumbnail has one keyboard focus stop: its native play button. Tab to it and press Enter or Space to play. Clicking anywhere on the thumbnail also plays the video. Set `playLabel` to name the button in the page language.

## Config

`config.brandedThumb`:

| Field             | Type                             | Default        | Description                                                                                                                                                    |
| ----------------- | -------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`         | `boolean`                        | `false`        | Plugin is a no-op unless `true`                                                                                                                                |
| `playButtonStyle` | `"minimal" \| "box" \| "circle"` | `"circle"`     | Visual style of the play button (CSS hook via `data-style`)                                                                                                    |
| `clickToLoad`     | `boolean`                        | `false`        | If `true`, defers `src` on the inner media element until the user clicks the overlay. The YouTube/Vimeo iframe (or `<video>` request) is never made until then |
| `playLabel`       | `string`                         | `"Play video"` | Accessible name of the play button; set it in the page language                                                                                                |

## Why clickToLoad

YouTube and Vimeo iframes fetch tracking cookies as soon as they load — even before the user plays anything. With `clickToLoad: true`, the iframe is never created until the user actually engages, which:

- Eliminates third-party cookies (no GDPR consent prompt needed for the embed itself)
- Improves Largest Contentful Paint dramatically (~200 KB of YouTube JS deferred)
- Keeps your privacy story clean

**The poster is a request too.** `clickToLoad` holds back the video provider, not the `poster` image: the browser fetches the poster when the thumbnail comes into view (it uses `loading="lazy"`). A poster from `i.ytimg.com` (YouTube's thumbnail CDN) therefore sends the visitor's IP address and your site's address (`Referer`, by default the origin) to Google before any click. For full privacy, serve your own poster from your domain or CDN (for example a frame exported from the video), and give it the same aspect ratio as the player.

## Events

| Name          | Payload     | When                    |
| ------------- | ----------- | ----------------------- |
| `thumb:click` | `undefined` | User clicks the overlay |

## License

Apache-2.0.
