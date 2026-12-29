---
layout: ../../layouts/Docs.astro
title: Core API — Playerstack
description: Reference for Playerstack singleton, plugin contract, event bus, and config provider.
---

# Core API

Everything in [`@playerstack/core`](https://github.com/jurczykpawel/playerstack/tree/main/packages/core).

## Playerstack singleton

The entry point. Register plugins, then call `define()` to register the custom element.

```ts
import { Playerstack } from "@playerstack/core";

Playerstack.use(somePlugin).use(anotherPlugin).define();
```

| Method        | Returns                        | Description                                          |
| ------------- | ------------------------------ | ---------------------------------------------------- |
| `use(plugin)` | `Playerstack` (chainable)      | Register a plugin. Throws on duplicate `name`        |
| `plugins()`   | `readonly PlayerstackPlugin[]` | Registered plugins; the live list, do not modify it  |
| `define()`    | `void`                         | Register `<player-stack>` custom element. Idempotent |

## PlayerstackPlugin

The interface every plugin implements:

```ts
interface PlayerstackPlugin {
  readonly name: string;
  init(ctx: PlayerstackContext): void | Promise<void>;
  destroy?(ctx: PlayerstackContext): void;
}
```

- `name` is unique within a Playerstack instance — duplicates throw
- `init` runs after the config has loaded and the media element is mounted, in registration order
- `init` is awaited — async plugins block later plugins (rare, but supported)
- `destroy` runs on element disconnect, in **reverse** registration order
- Errors in `destroy` are caught and logged — every plugin gets cleaned up even if one throws

## PlayerstackContext

What `init` and `destroy` receive:

```ts
interface PlayerstackContext {
  events: EventBus; // typed pub/sub
  container: HTMLElement; // the <player-stack> itself
  mediaPlayer: HTMLElement; // the media element: <video>, <youtube-video>, <hls-video>, …
  config: PlayerstackConfig;
}
```

Plugins read their slice of `config` and mutate `mediaPlayer` and `container` as needed. Use `events` to communicate with other plugins or your application.

## EventBus

Strongly typed pub/sub.

```ts
const bus = createEventBus<{ "cta:click": { label: string; url: string } }>();

const unsubscribe = bus.on("cta:click", ({ label, url }) => {
  console.log(label, url);
});

bus.emit("cta:click", { label: "Buy", url: "..." });
unsubscribe();
// or:
const removed = bus.off("cta:click", handler); // returns boolean
```

| Method                | Returns                   |
| --------------------- | ------------------------- |
| `on(name, handler)`   | unsubscribe function      |
| `off(name, handler)`  | boolean (was it removed?) |
| `emit(name, payload)` | void                      |

Handlers that throw don't stop later handlers — errors are logged.

## ConfigProvider

How config gets loaded for a `<player-stack>` element.

```ts
interface ConfigProvider {
  readonly name: string;
  load(element: HTMLElement): Promise<PlayerstackConfig>;
}
```

The default is `createInlineConfigProvider()`, which reads `src`, `poster`, `title`, `preload` attributes plus the `data-config` JSON attribute. JSON wins on merge when the player starts; a later change to one of those attributes (during or after start) overrides the JSON value.

Replace the default in a module that your entry file imports:

```ts
// config-provider.ts
import { setConfigProviderForElement } from "@playerstack/core/element";
setConfigProviderForElement(myProvider);
```

```ts
// main.ts
import "./config-provider";
import { Playerstack } from "@playerstack/core";
```

`@playerstack/core` defines `<player-stack>` as soon as it is imported (plugins import it too), and players already on the page read their config once every module your entry file imports statically has run. Install the provider from `@playerstack/core/element` in any of those modules; one installed later (after an `await` or a dynamic import) misses the players already on the page. The hosted `playerstack.min.js` always uses the default provider; a custom provider needs a custom build (see `examples/12-sellf-integration`).

See [sellf-adapter](/docs/plugins/sellf-adapter) for an example.

## PlayerstackConfig

```ts
interface PlayerstackConfig {
  src: string; // required
  poster?: string;
  title?: string;
  preload?: "none" | "metadata" | "auto";
  crossorigin?: "anonymous" | "use-credentials"; // CORS mode of the media element, unset by default
  lang?: string; // language of the control labels
  labels?: Record<string, string>; // labels for `lang`
  hls?: Record<string, unknown>; // hls.js options, see the sources plugin
  [key: string]: unknown; // plugin-specific slices
}
```

`preload` is applied before the media element connects. For native MP4, `none` defers loading until playback and disables automatic previews. Omit it to preserve the browser default. Preview autoplay also respects `prefers-reduced-motion: reduce` from the first connection. Third-party providers determine their own loading behavior.

Plugin-specific slices live alongside the core fields:

- `controls` — for `controls-policy`
- `preview` — for `autopreview`
- `brandedThumb` — for `branded-thumb`
- `ctaEnd` — for `cta-end`

See each plugin's docs for its slice schema.

## Errors

`<player-stack>` dispatches a bubbling `playerstack:error` event. `detail.reason` is `"provider-load"` (the YouTube, HLS, Vimeo, Wistia or Twitch file did not load; `tag` and `error`), `"plugin-load"` (a plugin file of the hosted script did not load; `plugin` and `error`) or `"plugin-init"` (a plugin's `init()` threw; `plugin` and `error`).

## Control labels

media-chrome ships English labels (more languages only as separate dictionaries, without Polish). To name the controls in your language, set `lang` and pass `labels`, keyed by the English media-chrome strings. Missing keys stay English; `labels` has no effect without `lang`. Labels are plain text; a value containing `<` is ignored. One language applies to the whole page, so use the same `lang` on every player. Plugin texts have their own options (`replayLabel`, `skipLabel`, `emailGate.messages`). `lang` and `labels` do not change which visible text a control shows.

Polish, ready to copy:

```json
{
  "lang": "pl",
  "labels": {
    "video player": "odtwarzacz wideo",
    "Play": "Odtwórz",
    "Pause": "Pauza",
    "play": "odtwórz",
    "pause": "wstrzymaj",
    "Mute": "Wycisz",
    "Unmute": "Włącz dźwięk",
    "mute": "wycisz",
    "unmute": "włącz dźwięk",
    "seek": "przewijanie",
    "playback time": "czas odtwarzania",
    "{currentTime} of {totalTime}": "{currentTime} z {totalTime}",
    "{time} remaining": "pozostało: {time}",
    "video not loaded, unknown time.": "film niezaładowany, czas nieznany.",
    "hour": "godz.",
    "hours": "godz.",
    "minute": "min",
    "minutes": "min",
    "second": "s",
    "seconds": "s",
    "chapter: {chapterName}": "rozdział: {chapterName}",
    "Enter fullscreen mode": "Pełny ekran",
    "Exit fullscreen mode": "Zamknij pełny ekran",
    "enter fullscreen mode": "włącz pełny ekran",
    "exit fullscreen mode": "wyłącz pełny ekran",
    "Network Error": "Błąd sieci",
    "Decode Error": "Błąd dekodowania",
    "Source Not Supported": "Nieobsługiwane źródło",
    "Encryption Error": "Błąd szyfrowania",
    "A network error caused the media download to fail.": "Błąd sieci przerwał pobieranie filmu.",
    "A media error caused playback to be aborted. The media could be corrupt or your browser does not support this format.": "Odtwarzanie przerwane. Plik może być uszkodzony albo przeglądarka nie obsługuje tego formatu.",
    "An unsupported error occurred. The server or network failed, or your browser does not support this format.": "Nie udało się odtworzyć filmu. Zawiódł serwer lub sieć albo przeglądarka nie obsługuje tego formatu.",
    "The media is encrypted and there are no keys to decrypt it.": "Film jest zaszyfrowany i brakuje klucza."
  }
}
```

## Fullscreen

The fullscreen button makes the whole `<player-stack>` fullscreen, so everything mounted inside it (watermark, action bar, end card, email gate, intro card, your own plugin overlays on `ctx.container`) stays visible. Elements placed outside the player, such as the `chapters` list and the `yt-subscribe` bar, are not shown. Page CSS for fullscreen should target `player-stack:fullscreen` (not `media-controller:fullscreen`); decorations set on `player-stack`, such as `border-radius`, also apply there unless you reset them.

Where the browser has no element fullscreen (iPhones that offer it only for video) or rejects the request, the same button, and `requestFullscreen()` on `<player-stack>`, opens the video's own native fullscreen. That mode hides every HTML overlay, so overlays are visible there only while the video plays inline. If the video has not loaded yet, the click starts it and fullscreen opens once its metadata arrives. YouTube, Vimeo and Twitch embeds have no such mode, so the button is hidden for them there. Safari on iOS 26.5 does make the whole player fullscreen, overlays included (measured in the iOS Simulator).

## PluginRegistry

Lower-level — you usually don't need this directly. The Playerstack singleton uses it internally. Exposed in case you're writing tooling.

```ts
import { createPluginRegistry } from "@playerstack/core";

const reg = createPluginRegistry();
reg.register(plugin);
await reg.init(ctx);
reg.list(); // the registered plugins, in order
// ...
reg.destroy();
```

`reg.init(ctx)` throws if called twice without `destroy()` in between. A plugin whose `init()` throws or rejects does not stop the plugins after it: the registry logs the error, dispatches a bubbling `playerstack:error` event on `ctx.container` with `detail: { reason: "plugin-init", plugin, error }`, and `reg.init(ctx)` resolves to `false` (`true` when every plugin started).
