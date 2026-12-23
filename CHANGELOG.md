# Changelog

All notable changes to Playerstack will be documented in this file.

## Unreleased

### Breaking

- `custom-css`: `trustedCss` (and the deprecated `css`) now also needs the site owner's consent, because `data-config` may be written by people who cannot add scripts. **Migration:** add `data-allow-trusted-css` to the PlayerStack `<script>` tag, for example `<script src=".../playerstack.min.js" data-allow-trusted-css defer>`; in your own bundle register `createCustomCssPlugin({ allowTrustedCss: true })`. `acknowledgeTrusted: true` is still required; `tokens` are unchanged. Without consent the CSS is ignored with a console warning.

### Changed

- Docs site: unknown addresses answer 404 with their own page instead of 200 with the home page, so a mistyped script URL fails as an error.
- Docs: `branded-thumb` explains that `clickToLoad` does not hold back the poster image, so a poster from `i.ytimg.com` contacts Google before the click, and recommends a self-hosted poster for full privacy.
- `custom-css`: `trustedCss` is scoped with native `@scope` instead of checking selectors: every rule can match only the player and its descendants, whatever its selector, and owner rules keep their previous specificity. Browsers without `@scope` (Chrome/Edge before 118, Safari before 17.4, Firefox before 146) ignore `trustedCss` entirely (fail-closed); `tokens` still apply there. Selectors such as `& ~ p` or `:not(&)` are no longer rejected, they simply cannot reach outside the player.
- `custom-css`: CSS functions are checked against an allowlist in `trustedCss` and `tokens`; `src()`, `image()`, `cross-fade()`, `element()`, `paint()` and `attr()` are now rejected like `url()`.
- Overlay buttons and fields (`cta-end`, `email-gate`, `intro-card`, `action-bar`) are at least 44 px, and the email form's dismiss button matches the other outline buttons.
- Text on `--ps-accent` is white or black, whichever contrasts better; on the default accent it is now black.
- With `brandedThumb.clickToLoad`, the thumbnail no longer waits for the YouTube, Vimeo, HLS, Wistia or Twitch provider file: it shows at once and the provider downloads in parallel (thumbnail visible after a median 27 ms instead of 1,559 ms with a provider delayed by 1.5 s, Chromium).
- `analytics`: events go to `endpoint` with `fetch` (`credentials: "omit"`, `keepalive`, `no-cors`) instead of `navigator.sendBeacon`, so requests no longer carry cookies, as the docs promised. Endpoints that identified viewers by cookie should send an identifier in `customProps` instead. Firefox before 133 ignores `keepalive`, so the batch sent while leaving the page can be lost there.
- HTML in `ctaEnd.html`, `introCard.html` and `actionBar.html` loses `data-*` attributes and class names starting with `playerstack`: scripts on the host page (for example rails-ujs `data-method`) and PlayerStack's own styles act on them. **Migration:** style overlay HTML with your own class names; move any `data-*` hooks out of player config.
- The hosted `playerstack.min.js` is cached for 5 minutes (plus 10 minutes `stale-while-revalidate`) instead of a year, so fixes reach returning visitors within minutes. Provider and plugin files keep a one-year cache because the main script requests them with a content hash.
- HLS on Safari and iOS (Apple WebKit) plays in a native `<video>` and no longer downloads `playerstack-hls.js` (about 166 KB gzip less per page). Set `config.hls` to keep hls.js there; other browsers are unchanged.
- Self-hosting: unlike v0.1.0, YouTube, HLS, Vimeo, Wistia and Twitch are no longer inside `playerstack.min.js`; they load on first use from sibling files. Copy `playerstack-youtube.js`, `playerstack-hls.js`, `playerstack-vimeo.js`, `playerstack-wistia.js` and `playerstack-twitch.js` (plus the plugin and feature files, see [Self-host the bundle](https://playerstack.techskills.academy/docs/getting-started/#self-host-the-bundle)) next to `playerstack.min.js`, or the player stays empty and emits `playerstack:error` for those sources; `bash scripts/copy-standalone.sh <dir>` copies the complete set.
- The `playerstack` package no longer declares a `browser` entry pointing at the standalone script, so bundlers pick the ESM build, which does not fetch sibling files (the package is not on npm yet).
- `data-config` wins over the `src`, `poster`, `title` and `preload` attributes when the player starts; changing one of those attributes later overrides it (documented, behaviour unchanged).

- `sticky`: below a 600 px viewport the pinned player now spans the screen at the bottom (8 px gaps plus safe-area insets) instead of a `40vw` corner box; `position` does not apply there and `offset` is only the bottom gap. At every width it grows to `min(60dvh, 420px)` while a CTA card, e-mail form or intro card is open.

### Fixed

- Relative file addresses (`film.mp4`, `/v.mp4`, `../v.m3u8`, `//host/v.webm`) in `src` play instead of failing with "cannot resolve source"; they resolve against the page address, `<base href>` included. A relative `poster` image is now shown instead of being ignored. Plugins, analytics and email-gate receive the absolute URL (#75).
- Docs playground, local playground and examples play the sample video hosted with the docs (`/demo.mp4`, 12 s, no sound) instead of `media.w3.org`, which can refuse browser requests. Preset and example timings fit the shorter clip (#69).
- Fullscreen button without element fullscreen (some iPhones) or with a rejected request: it opens the video's native fullscreen, also before the video has loaded (iOS used to throw there, so the click did nothing), and it is hidden for embeds that have no such mode instead of doing nothing (#37).
- In-player preview (`preview.enabled` without `preview.src`): the native `<video>` is muted from the start. It could begin with sound until the `autopreview` plugin muted it, and `analytics` then counted the preview as watch time (#43).
- A plugin whose `init()` throws no longer stops the plugins after it (for example an invalid `preview.threshold` used to switch off the e-mail gate). The error is logged and `<player-stack>` dispatches `playerstack:error` with `reason: "plugin-init"` and the plugin name. A source the `sources` plugin rejects is cleared, so a click-to-load thumbnail never loads it.
- `sources`: YouTube and Vimeo URLs with a scheme other than `http:` or `https:` (for example `javascript://www.youtube.com/...`) are rejected like the other providers. The core picks the YouTube, Vimeo, Wistia or Twitch element from the URL's host, as the parsers do, so a host such as `evil.example/?youtube.com` no longer gets a provider element.
- `email-gate`: `webhookUrl` and `challengeUrl` must be `https:`; plain `http:` works only on loopback (`localhost`, `127.0.0.1`, `[::1]`) for local development. A challenge with `maxnumber` above 10,000,000 is refused. The submitted `src` drops its fragment and every query parameter except the video ids `v`, `video` and `channel`, so signed-URL tokens no longer reach the webhook. **Migration:** move an `http:` lead endpoint to `https:`.
- `analytics`: events carry `src` without signed-URL tokens (same rule as `email-gate`), and an `email` field from a bus event (for example `email-gate:submit` in `forwardBusEvents`) is never forwarded to the endpoint or `gtag`.
- `custom-css`: brackets inside quoted strings in a `trustedCss` selector no longer confuse the scope check (they let `&` inside a pseudo-class or a sibling combinator through), and a selector such as `& [x] + span` inside the player is no longer rejected.
- `custom-css`: the scope check for `trustedCss` also drops sibling combinators after a compound containing `&` (`&:hover ~ p`) and `;`, `{` or `}` inside parentheses or brackets, which could still reach elements outside the player.
- The end card no longer shows through an `email-gate` form at the end of the video; it appears when the form closes (#14).
- The email form's success message is shown over the video for five seconds instead of being clipped below the player (#14).
- Wistia `fast.wistia.com/embed/medias/ID` and `/embed/iframe/ID` URLs now play: the player was handed `medias/ID` as the media id (#36).

- `chapters`: `containerSelector` no longer mounts the list inside links, buttons, labels, `<summary>` or form fields, where a click on a chapter would trigger that element; an invalid selector no longer stops the player's later plugins. In both cases the list goes after the player with a console warning.
- `config.hls` passes only number and boolean options to hls.js; string and object options are ignored. Options such as `abrEwmaDefaultEstimate`, `startLevel`, `capLevelToPlayerSize` and `maxBufferLength` work as before.
- `custom-css`: `trustedCss` that could style elements outside its player is dropped: `&` inside a pseudo-class, a sibling combinator after the player, an unclosed string or comment, and at-rules other than `@media`, `@supports`, `@container`, `@layer` and `@keyframes`.
- `sticky`: the pinned-player styles apply only to the `<player-stack>` element, so overlay HTML that reuses the `playerstack-sticky` class stays inside the player. Specificity is unchanged.
- `sticky`: the close button is 44 px and stays clickable above overlays; top action bars and the intro card close button no longer sit under it; an inline size on `<player-stack>` no longer pushes the pinned player off screen (#24).
- WordPress shortcode example: shortcode attributes can no longer add their own `data-config` keys; `accent` accepts only hex colors.
- `branded-thumb`: removing or rebuilding a click-to-load player before the click no longer writes the held source to the media element, which made YouTube and Wistia load their API scripts without a click.
- `brandedThumb.clickToLoad`: when `playerstack-plugin-branded-thumb.js` cannot load, the player no longer loads the video source on its own; the first click on the player loads it. Changing `src` before the click rebuilds the player so the new source also waits for the click.
- `data-provider-base`: when the PlayerStack `<script>` has a `src`, only its own attribute sets where provider and plugin files load from; other scripts on the page count only for inlined or module copies, and only JavaScript `<script>` elements (not SVG or inert types).
- `cta-end`: a CTA with `at: "start"` also appears when the browser starts the video without a `playing` event, which WebKit sometimes does (#71).
- Custom builds: the module that installs a config provider with `setConfigProviderForElement` no longer has to be the first import (#9).

### Added

- `email-gate`: `emailGate.locale` (for example `"en"` or `"en-GB"`) is sent as `locale` in the submission and the `email-gate:submit` event, so the server can answer in the viewer's language; the Sellf adapter passes it through.
- `lang` and `labels` name the player controls in another language (one language per page).
- `data-provider-base` on a `<script>` sets the directory of provider, plugin and feature files for a renamed, inlined, combined or `type="module"` copy of `playerstack.min.js` (WordPress cache and optimization plugins).
- Versioned script URLs: every release that changes the bundle is also published under `https://playerstack.techskills.academy/v/<id>/` (immutable cache, earlier versions stay available). `/docs/versions` shows the current `<script>` snippet with `integrity` and `crossorigin`; `/v/versions.json` lists all versions with `sha384` hashes of every file.
- The documentation site sends a Content Security Policy, `frame-ancestors 'self'`/`X-Frame-Options: SAMEORIGIN` and `Permissions-Policy`. Player scripts stay loadable from any origin.

- `sellf-adapter`: `allowTrustedCss: true` keeps `customCss.trustedCss` from the Sellf response (the page must still allow raw CSS).
- `watermark.moveInterval` moves the watermark to a random spot inside the frame, above the control bar, every given number of seconds (`moveTransition` `smooth` or `jump`; reduced motion always jumps). `watermark.reinsert` puts a removed overlay back. All off by default; the Sellf adapter passes them through.

- `ctaEnd.at` (`"start"` or seconds) and `ctaEnd.atPercent` show the CTA card at the start or during playback: the video pauses and a skip button (`skipLabel`, also `Escape`) resumes it. `ctaEnd.frequency` limits the card to once per playback or per session. These modes download `playerstack-cta-end-timed.js` on demand; self-hosted setups must ship it. New events `cta:show` and `cta:skip`, forwarded by analytics by default.
- `actionBar.hideAt` / `hideAtPercent` give the bar a time window, `actionBar.variant: "badge"` renders it as a corner box, and `action-bar:show` reports its first appearance.
- The Sellf adapter passes the new `ctaEnd` and `actionBar` fields.
- The standalone script now starts analytics before the other plugins, so events reported while they start are counted.

- `analytics.watchTime` sends `watch_progress` (furthest point, seconds really watched, duration, percent) in batches on pause, end, page hide and source change; `watchTimeInterval` adds periodic sending. Off by default.

- `sticky.position` picks the viewport corner of the pinned player (`bottom-right` by default, `bottom-left`, `top-right`, `top-left`) and `sticky.offset` sets its distance from the edges in pixels.

- Chapters: `markers: true` splits the progress bar at chapter starts, names the chapter on hover, on keyboard focus and in the slider's value text, and jumps to the exact start on a click next to a marker. `menu: true` adds a chapters button and menu to the control bar (`menuLabel` names it). Both are off by default.

- `preview.src` (with optional `preview.type`) plays a separate light, muted, looping clip under the branded-thumb play button while the player is in view; the click aborts the preview download and starts the full video from 0:00 with sound and controls. Requires `brandedThumb` `enabled` and `clickToLoad`; reduced motion and `preload: "none"` skip the preview entirely.

- Load email-gate optional fields and hardened submission code as separate versioned standalone modules; open forms never download the ALTCHA solver.

- Demonstrate uninterrupted after-video email collection on the landing page with a typed configuration example.

- Configurable marketing consent in email forms, with unchecked-by-default selection, wording/version payloads, and an optional required signup mode with translated validation.

- Email-gate after-video forms (`at: "after"`), optional privacy text/link and product identifier, dismissal, translated messages, and configurable memo retention.
- Email-gate supports object or base64 ALTCHA submissions with a fresh challenge and nonce per attempt; the README specifies the endpoint contract and response handling.

- `config.hls` passes options to hls.js for HLS sources, for example `abrEwmaDefaultEstimate` to choose the starting quality. Without it the hls.js defaults apply.

### Fixed

- Fullscreen now targets the whole `<player-stack>`, so watermark, action bar, end card, email gate and other overlays stay visible. Page CSS that targeted `media-controller:fullscreen` should target `player-stack:fullscreen`.
- The default watermark no longer blocks the fullscreen button: bottom corners sit above the control bar (`--ps-control-bar-clearance`, default `48px`), and only a linked watermark takes pointer events.
- Sticky unpins a player that enters fullscreen and does not pin it while fullscreen.
- Send email-gate challenge and submission requests without cookies; support CORS endpoints that allow the embedding origin without Allow-Credentials.

- Keep email-gate triggers active while optional fields download; retry failed field downloads and show the configured network error without an incomplete form.
- Shorten the missing `challengeUrl` console diagnostic, including removal of its documentation URL.

- Keep long email forms, end cards, and intro cards in their own scroll areas so all content and actions remain reachable without scrolling the player.

- Keep form focus on an enabled field while a submission is pending so completion can restore it to CTA or player controls.

- Share controller locks between thumbnails and overlays, including either initialization and closing order.
- Stop email form completion and dismissal when an event listener destroys the plugin; ignore pending request results after destruction.
- Keep email forms above other player overlays and restore focus when they close.
- Honor `emailGate.atPercent` without requiring an explicit `at` value.
- Make CTA and intro overlays disable covered controls and restore keyboard focus; replay starts from zero.
- Export shared overlay layer helpers for plugins.

- Keep covered player controls out of the tab order and move focus to play (or the controller when play is hidden) after keyboard activation of a branded thumbnail; mouse activation leaves focus to the browser. Visible controls from other plugins remain in the tab order.

- Forward the `preload` configuration and attribute to the media element before connection; `none` also disables automatic previews.
- Respect reduced motion before setting preview autoplay attributes.
- Give branded thumbnails one named native keyboard button, supporting Enter and Space while keeping the whole thumbnail clickable.

### Bundle size

- On 2026-10-25 at `d1c216b`, the standalone MP4 configuration with controls-policy, CTA and branded thumbnail measured 45.9 KiB gzip; adding email-gate measured 50.1 KiB (51,260 B), 60 B above the aspirational 50 KiB budget. Bun 1.4.4, zlib gzip level 9, KiB = 1024 B; sum of individually compressed downloaded JS files, excluding maps, notices, HTTP and media.

- Shared controller-lock, lifecycle, consent, and overlay-scroll integration brings the same configurations to 46.3 KiB (47,414 B) and 51.1 KiB (52,331 B, 1,131 B above budget), using the same date, runtime and compression method.

### License

- The project license changes from MIT to Apache License 2.0. `LICENSE` is the
  unmodified Apache-2.0 text, `NOTICE` carries the copyright line, and every
  `package.json` declares `Apache-2.0`. v0.1.0 below was released under MIT.

## v0.1.0 — 2026-05-09

Initial release. MIT, plugin-first, framework-agnostic embeddable video player.

### Core

- `@playerstack/core` — `<player-stack>` custom element wrapping Mux's
  [`media-chrome`](https://github.com/muxinc/media-chrome) and the matching
  [`youtube-video-element`](https://github.com/muxinc/youtube-video-element) /
  `vimeo-video-element` / `hls-video-element` (all MIT). Public
  `Playerstack.use(plugin).define()` API. Pluggable `ConfigProvider`
  abstraction. Typed event bus, plugin registry with sequential async init
  and reverse-order destroy.
- The custom element picks the inner media element from the URL
  (MP4/WebM → `<video>`; YouTube → `<youtube-video>`; Vimeo → `<vimeo-video>`;
  HLS → `<hls-video>`) and wraps it in `<media-controller>` with a default
  `<media-control-bar>`. Browser autoplay-muted policy applies to the native
  inner element; plugins talk to it via the standard HTML5 media API
  (`play`, `pause`, `ended`, `timeupdate`, `canplay`).

### Plugins (15, all MIT)

Marketing:

- `@playerstack/plugin-branded-thumb` — custom poster + click-to-load (LCP + GDPR)
- `@playerstack/plugin-cta-end` — overlay HTML at `ended` event with title, button (UTM), replay
- `@playerstack/plugin-action-bar` — mid-video dismissible CTA banner
- `@playerstack/plugin-email-gate` — pause-and-collect lead capture, localStorage memo
- `@playerstack/plugin-yt-subscribe` — subscribe-on-YouTube bar
- `@playerstack/plugin-autopreview` — Intersection Observer driven muted autoplay; respects `prefers-reduced-motion`

E-Learning:

- `@playerstack/plugin-chapters` — clickable timecoded chapter list, syncs with playback
- `@playerstack/plugin-saved-position` — resume watching from last position
- `@playerstack/plugin-focus-mode` — auto-pause on tab blur

Performance & UX:

- `@playerstack/plugin-sources` — auto-detects YouTube, Vimeo, MP4, HLS, WebM, DASH from one `src` URL
- `@playerstack/plugin-controls-policy` — show/hide controls via whitelist; theme via `--ps-accent` / `--ps-bg-opacity` CSS vars; CSS-injection-safe color values
- `@playerstack/plugin-sticky` — corner-pin on scroll while playing

Branding:

- `@playerstack/plugin-watermark` — corner-pinned logo (image) or text overlay with optional click-through; configurable position, opacity, margin, width
- `@playerstack/plugin-custom-css` — inject arbitrary CSS scoped to a single `<player-stack>` instance via native CSS Nesting; Presto Pro feature parity. Sanitizes `</style>`, `@import`, `expression(`, `javascript:`

Analytics & integrations:

- `@playerstack/plugin-analytics` — beacon / `gtag` event forwarder
- `@playerstack/plugin-sellf-adapter` — `createSellfConfigProvider({ baseUrl })` reads config from `/api/products/:id/playerstack` (opt-in, not in standalone bundle)

### Bundle

- Standalone `playerstack` UMD pre-registers all 15 marketing/e-learning/performance/branding/analytics plugins
- 790 KB raw / 232.3 KB gzipped — every Mux media-element bundled so a single `<script>` tag covers every source type
- Lazy-loading the wrapper elements per source type (so MP4-only pages skip YouTube/Vimeo/HLS) is on the post-v0.1 roadmap

### Tests

- 237 unit tests across 17 packages (strict TDD, Vitest + happy-dom)
- 4 Playwright E2E tests targeting `apps/playground`
- All green on CI

### Documentation

- Astro 6 docs site at `playerstack.sellf.app` — landing, full `/docs` (getting-started, API, recipes, per-plugin pages), interactive `/playground` with 19 presets and per-preset "what to look for" tip panels
- robots.txt + llms.txt + sitemap + JSON-LD `SoftwareApplication` schema + OG/Twitter meta

### License

- Core + 16 MVP plugins: **MIT**
- Premium plugins (post-MVP): `@playerstack-pro/*`, proprietary, separate repo
