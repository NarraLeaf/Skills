# Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Install refused | `manifest.json` invalid: `manifestVersion` not 2, bad `id`/`version`, no `entries`, an entry or the icon missing from the folder, a derived permission kind written in `permissions`, an unknown `contributes` key. `check-plugin.mjs` is an auxiliary check and does not cover the full schema; install `dist/`, not the source folder. |
| Installed but not loaded | Not enabled, permissions not approved, no `entries.studio`, or a `lastError` (shown in the Plugins panel). Fix, rebuild, reinstall, press **Retry** in its row menu. |
| Changes do not show up | Not reloaded yet. Rebuild, reinstall `dist/`, then **Reload in this workspace** from the plugin's row menu in the Plugins panel. Runtime changes need Dev Mode started again. |
| "type is not declared" / registration throws | The node, effect or test id is missing from `contributes`, or not prefixed with the plugin id. |
| `Failed to resolve module specifier "narraleaf-studio/plugin"` | The entry was not built as ESM with the host modules external, or it imports another file of the package at runtime. Use the template's `build.mjs`. |
| Two Reacts / hooks crash ("Invalid hook call") | `react` or `react-dom` got bundled. Keep them in `build.mjs` `EXTERNALS`. |
| `definePlugin` / `defineRuntimePlugin` is undefined | Wrong entry for the target: the studio entry imports `narraleaf-studio/plugin`, the runtime entry `narraleaf-studio/runtime`. |
| A layout class has no effect (grid collapses, gap missing, colour default) | The class is not in Studio's stylesheet. `check-plugin.mjs` lists it; use a class from `assets/studio-classes/*.txt` or an inline style. |
| A focus ring never appears on a button or input | Studio strips rings on native controls. Use `focus:border-primary` or `nl-focus-ring`. |
| Tooltip looks like a system tooltip | `title=` was used. Use `data-tip`. |
| Node works in the editor, does nothing in the game | No runtime entry, or the runtime entry did not register that node. Register the same defs in both entries. |
| Node's `execute` never runs | It is `isPure: true`. Make it `isPure: false` with exec pins. |
| `ctx.game.store` is undefined | The capability is not declared in `runtimeCapabilities`, or the node is running in the editor (where every gated domain is absent). Degrade with `?.`. |
| Built-in widget visible in the editor, missing in the game | Built-in Studio plugin only: the runtime entry did not `app.game.widgets.register` it. |
| `eval`, `new Function` or string `setTimeout` fails | The framed plugin CSP blocks these mechanisms. Replace the dependency or build. |
| Panel state resets after moving the panel | The view remounted. Persist durable state in a module variable or `app.services.storage`. |
| `window` / `document` cannot see workspace elements | Use the view element's `ownerDocument` and `ownerDocument.defaultView`; the workspace DOM is not shared with the frame. |
| `app.services.widgets.register` throws | A third-party framed plugin cannot register an editor-side widget or Studio editing surface. Use `app.services.widgets.get/list/has` only, or build the feature as a panel, blueprint node, story action, inline text effect or runtime overlay. |
| Canvas shows "unknown widget" | Built-in Studio plugin only: the plugin is missing, disabled, or its editor-side widget registration did not load. Third-party plugins cannot add a widget type. |
| Canvas shows "widget failed to draw" | Built-in Studio plugin only: the widget `render` threw; the stack is in the workspace DevTools console. |
| Player-facing text not translated | Hard-coded in the renderer. Read it through `game.locale.text/words`. |
| Plugin data missing in the shipped game | The namespace is not in `contributes.runtimeData`, or the game reads it with a different name. |
| Panel shows stale data after restoring a version or an undo | No `workspace.registerReloader`. |
| Writes throw | The project is frozen (or the agent tool is `write: false`). Route writing controls through `ui.useFreezeGuard()`. |
| Keybinding works on macOS only | It uses `cmd`, which means Meta everywhere. Use `mod`. |
| Story line never continues | `run` never resolves, or ignores `signal`. Resolve on completion and on abort. |
| Preview: "Plugin validation failed" | A node, story action or inline text effect the project uses has no runtime provider: plugin disabled, no runtime entry, or the type not in `contributes`. |
| `fetch` blocked in the game | Host not in `contributes.network` (with a path, e.g. `https://api.example.com/*`), or the project does not allow HTTP. |
| Registry CI fails | The zip's `manifest.json` or icon differs from the registration, the version is already published with a different zip, or `index.json` was not regenerated. |
