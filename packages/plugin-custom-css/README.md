# @playerstack/plugin-custom-css

Two-tier styling for `<player-stack>`:

1. **`tokens`** — validated CSS custom properties (`--ps-*`) applied as inline style. The right surface for theming driven by a CMS, a SaaS dashboard, or any config string you didn't author yourself.
2. **`trustedCss`** — raw CSS, auto-scoped to the player instance. Requires an explicit `acknowledgeTrusted: true` and the site owner's consent (`data-allow-trusted-css` on the PlayerStack `<script>` tag, or `createCustomCssPlugin({ allowTrustedCss: true })` in your own bundle), and is intended for stylesheets you author in your own codebase.

Part of [Playerstack](https://github.com/jurczykpawel/playerstack). The standalone [`playerstack`](https://playerstack.techskills.academy/playerstack.min.js) bundle includes this plugin by default — use this package directly only if you're using `@playerstack/core` and composing your own bundle.

## Install

This plugin is included in the standalone script, so there is nothing to install:

```html
<script
  src="https://playerstack.techskills.academy/playerstack.min.js"
  defer
></script>
```

The `@playerstack/*` packages are not published to npm yet; to compose your own bundle, build it from this repository.

## Use — theming via tokens

```ts
import { Playerstack } from "@playerstack/core";
import { customCssPlugin } from "@playerstack/plugin-custom-css";

Playerstack.use(customCssPlugin).define();
```

```html
<player-stack
  src="https://youtu.be/dQw4w9WgXcQ"
  data-config='{
    "customCss": {
      "enabled": true,
      "tokens": {
        "--ps-accent": "#008aff",
        "--ps-radius": "12px"
      }
    }
  }'
></player-stack>
```

Tokens are applied as inline `style="--ps-…: …"` properties on the `<player-stack>` element and cascade into Mux media-chrome. Token names must match `--ps-*`. Values are passed through `validateTokenValue` — entries that don't pass are silently dropped, so this surface is safe to wire to a CMS, shortcode attribute, or any other untrusted string.

## Use — trusted raw CSS

```html
<player-stack
  src="https://example.com/v.mp4"
  data-config='{
    "customCss": {
      "enabled": true,
      "trustedCss": "& video { filter: contrast(1.1); } & media-control-bar { background: rgba(0,0,0,0.6); }",
      "acknowledgeTrusted": true
    }
  }'
></player-stack>
```

The page must allow raw CSS, because `data-config` may be written by people who cannot add scripts:

```html
<script
  src="https://playerstack.techskills.academy/playerstack.min.js"
  data-allow-trusted-css
  defer
></script>
```

```ts
import { Playerstack } from "@playerstack/core";
import { createCustomCssPlugin } from "@playerstack/plugin-custom-css";

Playerstack.use(createCustomCssPlugin({ allowTrustedCss: true }));
```

Raw CSS is scoped to this player instance with `@scope`. Use `&` to target descendants. Without `acknowledgeTrusted: true` or the consent above, the raw CSS is dropped and a console warning is logged. CSS containing a backslash is always rejected.

Don't assemble `trustedCss` from CMS values, end-user input, or third-party API responses — wire those through `tokens` instead.

## Config

`config.customCss`:

| Field                | Type                     | Default | Description                                                                                                                        |
| -------------------- | ------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`            | `boolean`                | `false` | Plugin is a no-op unless `true`                                                                                                    |
| `tokens`             | `Record<string, string>` | `{}`    | CSS custom properties. Keys must be `--ps-*`. Values are validated; entries that don't pass are silently dropped.                  |
| `trustedCss`         | `string`                 | —       | Raw CSS, scoped to this player instance with `@scope`. Requires `acknowledgeTrusted: true` and owner consent.                      |
| `acknowledgeTrusted` | `boolean`                | `false` | Required to apply `trustedCss`. The verbose name is intentional.                                                                   |
| `css`                | `string`                 | —       | _Deprecated._ Same shape as `trustedCss` but logs a warning. Still gated on `acknowledgeTrusted: true`. Removed in a future major. |

## How scoping works

`trustedCss` is wrapped in `@scope (player-stack:has([data-ps-id="<unique-id>"])) { :where(:scope):is(player-stack:has([data-ps-id="<unique-id>"])) { ... } }` and injected as a `<style data-playerstack="custom-css">` in `<head>`. Each `<player-stack>` on the page gets its own scope, so styles never leak between instances. `@scope` lets every rule match only the player and its descendants, whatever the selector says: `& ~ p`, `:not(&)` or `html p` can style nothing outside the player. The inner rule has the same specificity as the earlier `player-stack:has(...) { ... }` wrapper (0-1-1 for the root, `& video` 0-1-2), so existing CSS keeps working. Browsers without `@scope` (Chrome/Edge before 118, Safari before 17.4, Firefox before 146) ignore `trustedCss` entirely; use `tokens` for theming that must work there.

The whole CSS is still dropped, with the same console warning as other rejected CSS, when it could break out of the wrapper or load something: an unbalanced `{` or `}`, `;`, `{` or `}` inside parentheses or brackets, a string or comment left open, a backslash, at-rules other than `@media`, `@supports`, `@container`, `@layer` and `@keyframes`, and any function outside the allowlist of value, colour, gradient, transform, filter, easing, grid, shape, selector and condition functions (so `url()`, `image()`, `image-set()`, `src()`, `cross-fade()`, `element()`, `paint()` and `attr()` are rejected). `tokens` values follow the same function allowlist.

Inside the wrapper, CSS Nesting applies, so you can:

```css
/* style the player root itself */
border-radius: 16px;
box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);

/* descend with & */
& video {
  filter: grayscale(1);
}

& media-control-bar {
  background: rgba(0, 0, 0, 0.8);
}

/* at-rules nest naturally */
@media (min-width: 800px) {
  & .playerstack-watermark {
    width: 120px;
  }
}
```

## Coordinating with `controls-policy`

`controls-policy` already manages a `data-ps-id` attribute on the inner media element to scope its hide rules. `custom-css` reuses the same id — no conflict. If neither plugin is active and you want to write CSS, set `data-ps-id` yourself before `custom-css` initializes.

## License

Apache-2.0.
