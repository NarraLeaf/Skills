# From a request to the plugin API

Use this table to turn what the user asked for into entries, registrations, manifest declarations
and permissions. Find every row the request touches (most plugins touch two or three), then write
the plan in SKILL.md step 2 from them.

**Two entries, two worlds.** The **studio entry** (`entries.studio`, `definePlugin`, imports
`narraleaf-studio/plugin`) runs in a plugin-owned frame in the editor and can add panels, editor
tabs, actions and other documented UI, while project storage and privileged calls are proxied to
Studio. It cannot access the workspace DOM or React tree, and it cannot add interface widgets. The
**runtime entry** (`entries.runtime`, `defineRuntimePlugin`, imports `narraleaf-studio/runtime`)
runs inside the game - Dev Mode, Preview and the shipped build - and is the only place game
behaviour executes. Anything the player experiences needs the runtime entry; anything only the
author touches needs only the studio entry.

## Request → API

| The user wants... | Entry | Register with | Declare in `contributes` | Read |
|---|---|---|---|---|
| A side panel in the editor (a tool, a manager, a dashboard) | studio | `app.services.ui.panels.register({ id, title, icon, position, component })` | - | studio-api.md, plugin-ui-design.md |
| A full editor tab (a large editor, a table, a preview) | studio | `app.services.ui.editors.open(tab)` from a panel button or an action | - | studio-api.md, plugin-ui-design.md |
| A toolbar / menu action | studio | `app.services.ui.actions.register` or `registerGroup` (menus, submenus) | - | studio-api.md |
| A keyboard shortcut | studio | `app.services.ui.keybindings.register({ id, key, handler })` | - | studio-api.md |
| Toast messages | studio | `app.services.ui.notifications.info/success/warning/error` | - | studio-api.md |
| Save plugin data with the project | studio | `app.services.storage.readJson/writeJson(namespace)` + `workspace.registerReloader` | - | studio-api.md |
| That saved data must also be readable **in the game** | both | studio writes with `storage.writeJson`; runtime reads `app.game.data.readJson(namespace)` | `runtimeData: ["<id>.<ns>"]` | studio-api.md, runtime-api.md |
| A new **blueprint node** (logic block authors wire up) | both | studio `app.services.blueprintNodes.registerMany(defs)`; runtime `app.game.blueprintNodes.registerMany(defs)` - the same defs from a shared `nodes.ts` | `blueprintNodes: [types]` | blueprint-nodes.md |
| A node whose dropdown lists live project data | studio | `blueprintNodes.registerDynamicSelectOptionsSource(sourceId, provider)` | (node as above) | blueprint-nodes.md |
| A node that outputs records (a list of items, achievements) | both | node with `isPure: false` + `outputValues`; pin type `array<struct:<id>>` | `structs: [...]` | blueprint-nodes.md |
| Read the widget types already registered in Studio | studio | `app.services.widgets.get(type)`, `list()`, `has(type)` | - | studio-api.md |
| Inspect the active project reference or subscribe to quote/active changes | studio | `app.services.references.list()`, `active()`, `onActiveChange()`, `onQuote()` | - | studio-api.md |
| A **story command** (a line in the scene script, `/roll`) | both (studio only if it inserts standard blocks) | studio `app.services.story.actions.register({ id, label, keywords, createBlock, params })`; runtime `app.game.storyActions.register({ id, run })` | - (the line carries the plugin id) | widgets-and-story.md |
| A **mini-game or interactive moment** inside the story | both | story action whose `run` mounts `app.game.ui.overlay.mount(render)` and resolves when done; result into a variable with `app.game.state.set` | `runtimeCapabilities: ["ui.overlay", "state.read", "state.write"]` | widgets-and-story.md, runtime-api.md |
| A dialogue **text effect** (shaking, waving, glowing words) | both | studio `app.services.inlineTextEffects.register({ id, label, params })`; runtime `app.game.inlineTextEffects.register({ id, render })` | `inlineTextEffects: [ids]` | widgets-and-story.md |
| React to game events (scene entered, choice made, ending reached, save written) | runtime | `app.game.events.on(name, listener)` | `runtimeCapabilities: ["events"]` | runtime-api.md |
| Read or write the author's story variables | runtime | `app.game.state.get/set(scope, key)` | `runtimeCapabilities: ["state.read"]` (+ `"state.write"`) | runtime-api.md |
| Persistent per-player storage (achievements, unlocks, settings) | runtime | `app.game.store.get/set/remove/keys` | `runtimeCapabilities: ["store"]` | runtime-api.md |
| Saves (list, read metadata, write, load) | runtime | `app.game.saves.*` | `"saves.read"` / `"saves.write"`; plugin-owned slots in `reservedSaveIds` | runtime-api.md |
| Draw something over the game (HUD, toast, debug overlay) | runtime | `app.game.ui.overlay.mount(render)` | `runtimeCapabilities: ["ui.overlay"]` | runtime-api.md |
| Player-facing words in the player's language | runtime | `app.game.locale.text(key)` / `words(id, text)` (+ studio `localization.registerWords`) | `runtimeCapabilities: ["locale"]` | runtime-api.md |
| URL of a packaged asset in the game | runtime | `app.game.assets.url(assetId)` | `runtimeCapabilities: ["assets"]` | runtime-api.md |
| The desktop game's menu bar | runtime | `app.game.menu.set(spec)` (absent on web and Dev Mode) | `runtimeCapabilities: ["menu"]` | runtime-api.md |
| Change how the story compiles (markers, generated steps) | runtime | `app.game.story.registerCompilePass(pass)` | `runtimeCapabilities: ["story.compile"]` | runtime-api.md |
| Open a web page / store page from the game | runtime | `app.game.navigation.openExternal(request)` | `externalLinks: ["https://example.com/*", "steam://run/*"]` | runtime-api.md |
| Fetch data from a web API in the game | runtime | plain `fetch` to the declared hosts (the project must also allow HTTP) | `network: ["https://api.example.com/*"]` (path written out) | manifest.md |
| A native program shipped with the game (SDK bridge, platform API) | runtime | `app.game.sidecar.start(id)` → `request/notify/onEvent` | `sidecars: [...]` (+ `buildDependencies` for downloaded binaries) | manifest.md |
| A value the author must fill in before building (API key, App ID) | runtime reads it | `app.game.config.get(key)` | `buildConfig: [{ key, label, type, scope }]` | manifest.md |
| Engine memory and cache diagnostics | runtime | `app.game.diagnostics.imageCache()`, `app.game.process.memory()` | `"diagnostics"`, `"process.memory"` | runtime-api.md |
| A project check the author runs from Run ▸ Test | studio | `app.services.tests.register(def)` | `tests: [ids]` | studio-api.md |
| Tools for the AI agent connected to Studio (MCP) | studio | `app.services.agent.registerTools(defs)` | `agentTools: [{ name, write }]`, optional `agentGuide` | studio-api.md |
| Syntax highlighting, preview or actions for text assets (`.md`, `.txt`) | studio | `app.services.textEditor.registerLanguage/registerPreview/registerAction` | - | widgets-and-story.md |
| Words the plugin's editor collects that a player reads, in the translation table | studio | `app.services.localization.registerWords({ list, subscribe })` | - | studio-api.md |
| A Studio interface language (language pack) | none needed for code | - | `locales: [...]` | manifest.md |
| Read or write files outside the project | studio | `app.privileged.fs.*` | `permissions: [{ kind: "filesystem", path, mode, recursive }]` | studio-api.md |
| Keep JSON data on this machine, outside the project | studio | `app.privileged.storage.read/write/remove/list` | `permissions: [{ kind: "api", capability: "storage.use" }]` | studio-api.md |
| Ask the main process to make an approved network request | studio | `app.privileged.agent.network.request/cancel/onFrame` | `permissions: [{ kind: "api", capability: "network.request" }]` (add `secrets.use` when using a sealed secret) | studio-api.md |
| Store a secret the plugin cannot read | studio | `app.privileged.agent.secrets.list/set/forget` | `permissions: [{ kind: "api", capability: "secrets.use" }]` | studio-api.md |
| Let a plugin-run agent call Studio's agent tools | studio | `app.privileged.agent.tools.list/call/onAwaitingApproval/state/setFullAccess/cancel` | `permissions: [{ kind: "api", capability: "agentTools.call" }]` | studio-api.md |
| Pick an asset from the project in a panel | studio | `ui.AssetSelector` | - | plugin-ui-design.md |

## What a plugin cannot do

Say so early instead of building around it:

- **No access to Studio's internals.** No `@/...` imports, no service registry, no Electron or Node
  APIs, no preload, and no workspace DOM or React tree. If the white-listed API does not cover the
  need, the honest answer is "Studio does not offer this to plugins"; suggest opening an issue on
  NarraLeaf-Studio.
- **No new interface widgets or Studio editing surface.** Third-party framed plugins cannot call
  `app.services.widgets.register` / `registerMany`; those calls throw. They may only inspect
  registered types with `get` / `list` / `has`. `contributes.widgets` and `widgetText` belong to
  built-in Studio plugins.
- **No new CSS.** Only classes Studio already compiled (plugin-ui-design.md section 0), plus inline
  styles.
- **No network from the editor side.** Studio's rule is that editor windows never fetch. Network
  belongs to the runtime entry (`contributes.network`) or a sidecar.
- **No `react-dom/client` in the game.** A runtime plugin never mounts its own React root; it draws
  through overlays and text effects.
- **Pure nodes cannot run plugin code.** A plugin node that outputs data must be `isPure: false`
  with exec pins (blueprint-nodes.md).
- **Value bindings do not re-run on plugin data.** A binding built on a plugin node refreshes only
  when the host's own dependencies change; drive changing plugin data with an event graph instead.
- **No transitions, transforms or engine presets yet.** These extension points do not exist.
- **The editor's `ctx.game` is empty.** In Studio, nodes run with every gated domain absent; they
  must degrade (`ctx.game.store?.set(...)`).

## Choosing the plugin id

`publisher.plugin-name`: lowercase letters, digits and `-`, at least one dot (`acme.dice-roller`).
It is permanent: every type, saved graph, story line and storage namespace carries it, and
changing it later breaks projects that used the plugin. Ask the user for their publisher handle
once (their GitHub name is a good default). Every contributed id starts with `<id>.`.

## Choosing entries

| The plugin... | Entries |
|---|---|
| Only changes the editor (panels, tools, agent tools, text editor, tests) | `studio` |
| Only changes the game and needs no authoring UI (an event logger, a menu bar from fixed data) | `runtime` |
| Gives authors something to place or write (nodes, story commands, text effects) that then runs in the game | `studio` + `runtime` |
