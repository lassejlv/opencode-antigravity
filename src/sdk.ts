import type { Bridge } from "./bridge.ts"
import { AntigravityLanguageModel } from "./model.ts"

/**
 * OpenCode loads the plugin once per location (directory), but the provider module can't see which
 * plugin instance it belongs to. Every live instance registers its bridge here, on `globalThis` so the
 * provider module finds it however OpenCode loads it. Unloading one location removes only its own bridge.
 */
const BRIDGES_KEY = Symbol.for("opencode-antigravity.bridges")

function bridges(): Set<Bridge> {
  const global = globalThis as Record<symbol, Set<Bridge> | undefined>
  return (global[BRIDGES_KEY] ??= new Set())
}

/** Registers a plugin instance's bridge and returns the function that unregisters it. */
export function registerBridge(bridge: Bridge): () => void {
  const set = bridges()
  set.delete(bridge)
  set.add(bridge)
  return () => {
    set.delete(bridge)
  }
}

/** The most recently loaded bridge that is still live. */
export function getBridge(): Bridge {
  let latest: Bridge | undefined
  for (const bridge of bridges()) latest = bridge
  if (!latest) throw new Error("The opencode-antigravity plugin is not loaded. Add it to `plugins` in opencode.json(c).")
  return latest
}

/**
 * AI SDK provider factory. OpenCode resolves the provider's `aisdk:file://.../sdk.ts` package to
 * this export (the first export whose name starts with `create`).
 */
export function createAntigravity(_options: Record<string, unknown> = {}) {
  return {
    specificationVersion: "v3" as const,
    languageModel: (modelId: string) => new AntigravityLanguageModel(modelId, getBridge),
  }
}
