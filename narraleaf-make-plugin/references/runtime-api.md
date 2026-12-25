# Runtime entry API (`narraleaf-studio/runtime`)

Checked against NarraLeaf Studio 2.0.0 (`runtimePluginApi.ts`). The runtime entry is **game code**:
it loads in the Dev Mode window, Preview and the shipped game, before the game boots.

```ts
import { defineRuntimePlugin } from "narraleaf-studio/runtime";

export default defineRuntimePlugin({
    setup(app) {
        // register game-side bindings on app.game
    },
});
```

- No Studio services, no `app.privileged`, no unload lifecycle (the return value is ignored).
  `setup` runs once per `pluginId@version`; a throw disables only this plugin and is logged.
- Host modules: `react`, `react-dom`, `react/jsx-runtime`. **`react-dom/client` is not provided**: a
  runtime plugin never mounts its own React root.
- The entry must be one self-contained ESM file (the template's `build.mjs` bundles it).

## Always present on `app.game`

| Member | Use |
|---|---|
| `blueprintNodes.register/registerMany(defs)` | Game execution of nodes; pass the same defs as the studio entry (only `type`, `displayName`, `execute` are read). |
| `widgets.register/registerMany({ type, render, logicApi? })` | Built-in Studio plugins only: game renderer that completes a widget type whose editor-side authoring half is already registered in Studio. Third-party framed plugins cannot add a new interface widget. |
| `inlineTextEffects.register/registerMany({ id, render, interactive? })` | Game renderer of text effects. |
| `storyActions.register/registerMany({ id, run })` | Game execution of the plugin's story lines. |
| `data.readJson<T>(namespace)` | Read a storage namespace the studio entry wrote and the manifest lists in `contributes.runtimeData`; `null` when absent. Synchronous. |
| `config.get(key)` | A `contributes.buildConfig` value the author filled in; `null` when unset. |
| `log(level, message)` | `"info" \| "warning" \| "error"`; prefixed `[plugin:<id>]` in the Dev Mode console and the game log. |

## Gated domains

Present **only** when declared in `contributes.runtimeCapabilities` (or the named key), and absent
in the editor's preview. Always test before use: `if (app.game.store) ...`, `ctx.game.store?.get(...)`.

| Domain | Declare | Members |
|---|---|---|
| `store` | `"store"` | `get<T>(key)`, `set(key, value)`, `remove(key)`, `keys()` - persistent per-player storage, all async. |
| `events` | `"events"` | `on(event, listener)` → cleanup, `available(event)`. Events: `preloadComplete`, `firstSceneReady`, `sceneEnter {sceneId}`, `sceneExit {sceneId}`, `dialogueEnd {textId}`, `choiceShown {options}`, `choiceMade {text}`, `characterPrompt {character, text}`, `audioPlayed {assetId}`, `gameEnd`, `endingReached {endingId, name}`, `beforeRestore`, `afterRestore`, `fullscreenChanged (boolean)`, `closeRequested`, `saveWritten {id}`. |
| `state` | `"state.read"` (+ `"state.write"` for `set`) | `get(scope, key)`, `set?(scope, key, value)`, `onChange(listener)`; scopes `"scene"`, `"saved"`, `"persistent"`. The author's story variables. |
| `saves` | `"saves.read"` (+ `"saves.write"`) | `listIds()`, `readMetadata(id)`, `write?(id, metadata?)`, `load?(id)`. Keep plugin-owned slots in `contributes.reservedSaveIds`. |
| `ui.overlay` | `"ui.overlay"` | `mount(render)` → cleanup. Draws above the game. |
| `assets` | `"assets"` | `url(assetId)`: the packaged URL of a project asset. |
| `locale` | `"locale"` | `current`, `onChange`, `text(key)` (project translation key, `null` if missing), `words(id, text)` (words the studio entry registered with `registerWords`). |
| `menu` | `"menu"` | `set(spec)`: replace the desktop game's whole menu bar. Absent on the web export and in Dev Mode. |
| `story` | `"story.compile"` | `registerCompilePass(pass)`: take part in compiling scenes. |
| `diagnostics` | `"diagnostics"` | `imageCache()`: engine image-cache counts, `null` before the game session starts. |
| `process` | `"process.memory"` | `memory()`: per-process memory of the game. Absent on web. |
| `navigation` | `contributes.externalLinks` | `openExternal(request)` for declared patterns. |
| `sidecar` | `contributes.sidecars` | `available(id)`, `start(id)` → handle `{ request, notify, onEvent, onExit, stop }`. Absent on web and mobile. |

Network: with `contributes.network` declared (and HTTP allowed in the project), plain `fetch` to the
declared hosts works in the game; everything else is blocked by the game's CSP.

## Widget renderer props

`RuntimeWidgetRendererProps`: `element`, `surface`, `document`, `children?`, `instanceKey?`,
`listItemScope?`, `renderChildren?`, `runtimeData?` (read-only `surfaceState`, `globalState`,
`pageProps`), `dispatchEvent?(eventName, payload?, options?)`, `game?`. The same props reach the
studio-side `render` (without `dispatchEvent` and `game`), so one renderer serves both entries.

## Story actions

`run({ params, signal, game })`: the story waits for the promise; a rejection is logged and the
story continues; rollback or load aborts `signal`; a save made while waiting re-runs the line;
skip mode stops at it. Write results back with `game.state?.set?.(scope, key, value)`. See
widgets-and-story.md.

## Performance timeline

The game writes User Timing entries named `nl.*` (`nl.boot`, `nl.scene.load`, `nl.preload.asset`,
`nl.save.write` ...) with typed `detail`s (`RuntimePluginTimelineName` and the `…TimelineDetail`
types). Observe them with a `PerformanceObserver` in `setup`; no capability is needed. Never show
the `assetId`/`url` they carry to a player.

## Things that are not here

No cleanup, no ordering between plugins, no transitions, transforms or engine presets, no
`react-dom/client`, and no third-party interface-widget registration. In the editor the gated
domains are all absent, and `storyActions` cannot run.
