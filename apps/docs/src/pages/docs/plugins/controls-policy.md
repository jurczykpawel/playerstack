---
layout: ../../../layouts/Docs.astro
title: controls-policy — Playerstack
description: Theme color, opacity, and selective control hiding.
---

# controls-policy

> Package: `@playerstack/plugin-controls-policy` ([source](https://github.com/jurczykpawel/playerstack/tree/main/packages/plugin-controls-policy)), not published to npm yet

Brand the player with a theme color, hide controls you don't want, all via a single CSS injection.

## Quickstart

```html
<player-stack
  src="https://youtu.be/dQw4w9WgXcQ"
  data-config='{"controls":{"show":["play","progress","time"],"accent":"#008aff","bgOpacity":0.6}}'
>
</player-stack>
```

This shows ONLY play, progress, and time controls. Volume and fullscreen are hidden via `display: none`. The `--ps-accent` CSS variable is set to your color.

## Config

`config.controls`:

| Field       | Type                                                                        | Default       | Description                                                                                          |
| ----------- | --------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------- |
| `show`      | `("play" \| "progress" \| "time" \| "volume" \| "fullscreen" \| "speed")[]` | (all visible) | If set, only listed controls are visible                                                             |
| `accent`    | string (CSS color)                                                          | none          | Sets `--ps-accent` CSS var. Validated against injection: `#hex`, named colors, `rgb()`, `hsl()` only |
| `bgOpacity` | number `[0..1]`                                                             | none          | Sets `--ps-bg-opacity` CSS var. Clamped to `[0..1]`                                                  |

Unknown control names in `show` are silently ignored — safer than throwing on a typo.

## How it works

- `accent` and `bgOpacity` become CSS variables set on `<player-stack>` itself (`--ps-accent`, `--media-brand`, `--video-brand`, `--ps-bg-opacity`).
- For hidden controls the plugin adds a `<style data-playerstack="controls-policy">` block to `<head>`, with `display: none` rules scoped to that player.

Both are removed when the player is removed.

## Multi-instance

Each `<player-stack>` gets its own scoped style block. You can put dozens of players on one page with different themes — they don't collide.

## Events

None. The plugin only injects CSS.
