import type { EventBus } from "./events";
import type { PlayerstackConfig } from "./config";

export interface PlayerstackContext {
  events: EventBus;
  container: HTMLElement;
  mediaPlayer: HTMLElement;
  config: PlayerstackConfig;
}

export interface PlayerstackPlugin {
  readonly name: string;
  init(ctx: PlayerstackContext): void | Promise<void>;
  destroy?(ctx: PlayerstackContext): void;
}

export interface PluginRegistry {
  register(plugin: PlayerstackPlugin): void;
  list(): readonly PlayerstackPlugin[];
  /** Resolves `false` when a plugin's init threw; the remaining plugins still start. */
  init(ctx: PlayerstackContext): Promise<boolean>;
  destroy(): void;
}

export function dispatchPlayerError(target: EventTarget, detail: Record<string, unknown>): void {
  target.dispatchEvent(new CustomEvent("playerstack:error", { bubbles: true, detail }));
}

export function createPluginRegistry(): PluginRegistry {
  const plugins: PlayerstackPlugin[] = [];
  let initialized = false;
  let generation = 0;
  let lastContext: PlayerstackContext | null = null;

  function register(plugin: PlayerstackPlugin): void {
    if (plugins.some((p) => p.name === plugin.name)) {
      throw new Error(`[playerstack] plugin "${plugin.name}" is already registered`);
    }
    plugins.push(plugin);
  }

  function list(): readonly PlayerstackPlugin[] {
    return plugins;
  }

  async function init(ctx: PlayerstackContext): Promise<boolean> {
    if (initialized) {
      throw new Error("[playerstack] plugin registry already initialized — call destroy() first");
    }
    const currentGeneration = ++generation;
    initialized = true;
    lastContext = ctx;
    let ok = true;
    for (const plugin of plugins) {
      if (generation !== currentGeneration) break;
      try {
        await plugin.init(ctx);
      } catch (error) {
        ok = false;
        console.error(`[playerstack] plugin "${plugin.name}" init failed:`, error);
        dispatchPlayerError(ctx.container, { reason: "plugin-init", plugin: plugin.name, error });
      }
    }
    return ok;
  }

  function destroy(): void {
    if (!lastContext) return;
    generation++;
    const ctx = lastContext;
    for (let i = plugins.length - 1; i >= 0; i--) {
      const plugin = plugins[i];
      if (!plugin?.destroy) continue;
      try {
        plugin.destroy(ctx);
      } catch (err) {
        console.error(`[playerstack] destroy of plugin "${plugin.name}" threw:`, err);
      }
    }
    initialized = false;
    lastContext = null;
  }

  return { register, list, init, destroy };
}
