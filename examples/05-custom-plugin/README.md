# 05 — Custom plugin (chapter markers)

A complete custom plugin: reads chapter timestamps from `config.chapterList`, renders a clickable list, syncs the active chapter with playback time.

This pattern is the canonical way to extend Playerstack — plugins read their slice of `ctx.config`, mutate the DOM, listen to events, and clean up in `destroy`.

## Run

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Plugin anatomy

```js
const states = new WeakMap(); // per-context state, multi-instance safe

const chapterListPlugin = {
  name: "demo-chapter-list", // unique; "chapters" is taken by the bundled plugin

  init(ctx) {
    const chapters = ctx.config.chapterList; // read your config slice
    if (!chapters?.points?.length) return; // no-op if not configured

    // Build UI, attach to DOM
    const list = document.createElement("ul");
    ctx.container.closest(".player").after(list);
    // ...

    // Listen to native media events on the underlying media element
    const onTimeUpdate = () => {
      /* update active chapter */
    };
    ctx.mediaPlayer.addEventListener("timeupdate", onTimeUpdate);

    // Store anything destroy needs to clean up
    states.set(ctx, { list, onTimeUpdate });
  },

  destroy(ctx) {
    const state = states.get(ctx);
    if (state) {
      ctx.mediaPlayer.removeEventListener("timeupdate", state.onTimeUpdate);
      state.list.remove();
    }
    states.delete(ctx);
  },
};

window.Playerstack.Playerstack.use(chapterListPlugin); // hosted script
```

With the hosted script, load it without `defer` and register the plugin in the next `<script>`, both before the first `<player-stack>` in the page.

## Best practices for plugin authoring

1. **Pure logic in a separate file**: extract config validation, format helpers, etc. into a non-DOM file with its own tests
2. **`WeakMap<PlayerstackContext, ...>` for state**: never use module-level mutable state, breaks with multiple players
3. **Add listeners in `init`, remove in `destroy`**: track every listener you add
4. **Read config defensively**: `ctx.config.chapterList?.points?.length` — config might not include your slice
5. **Don't throw in `init` for "no-op" cases**: just return early if your plugin isn't configured
6. **Document your config slice**: extend `PlayerstackConfig` interface in your plugin's types if publishing

## Alternative: TypeScript scoped package

If you want to publish your plugin (`@your-org/playerstack-plugin-chapters`):

```ts
import type { PlayerstackPlugin, PlayerstackContext } from "@playerstack/core";

export interface ChaptersConfig {
  points: Array<{ time: number; label: string }>;
  containerSelector?: string;
}

const states = new WeakMap<PlayerstackContext, ChaptersState>();

export const chaptersPlugin: PlayerstackPlugin = {
  name: "chapters",
  init(ctx) {
    const cfg = (ctx.config as { chapters?: ChaptersConfig }).chapters;
    if (!cfg?.points?.length) return;
    // ...
  },
  destroy(ctx) {
    states.get(ctx)?.cleanup();
    states.delete(ctx);
  },
};
```

Follow the layout of `packages/plugin-cta-end/` for reference.
