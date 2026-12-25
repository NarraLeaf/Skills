# Studio entry API (`narraleaf-studio/plugin`)

Checked against NarraLeaf Studio 2.0.0 (`src/renderer/plugin/index.ts`). The types in
`node_modules/narraleaf-studio` (the npm package of the same version) are the final word; open them
when a field is not listed here.

```ts
import { definePlugin, ui, AssetType, PanelPosition, type PluginApp } from "narraleaf-studio/plugin";

export default definePlugin({
    async setup(app) {
        // register things; return an optional cleanup
    },
});
```

- The studio entry loads in the **workspace window** when a project opens, and unloads when the
  plugin is disabled or uninstalled (or the window closes).
- `setup` may be async and may return a cleanup. **Every `register*` through `app.services` returns
  a `PluginCleanup` and is also tracked by the host**, which reclaims it on unload even if the plugin
  forgets. Return a cleanup only for what the host does not own: timers, your own `window`
  listeners, subscriptions.
- Every id a plugin registers (panel, action, keybinding, node, story action, text-editor
  contribution, storage namespace, dynamic option source, test) starts with `${app.plugin.id}.`.
- `app.plugin` is `{ id, name?, version?, publisher? }`; `app.manifest` the validated manifest.
- Never import `@/...`, Electron, Node built-ins, or call `getInterface()`. They do not exist for a
  plugin.

## Framed execution model

A third-party plugin's studio entry does not run in the workspace page. Studio creates a hidden
iframe for the plugin under its own `app://pf-<digest>` origin (`sandbox="allow-scripts
allow-same-origin"`) and imports the entry there. The frame is isolated from the workspace and from
every other plugin:

- The plugin cannot reach the workspace's `window`, `document`, DOM, React tree, Studio modules or
  another plugin. `app.services` and `app.privileged` are message-bound equivalents; only the
  documented API exists.
- Panels, editor tabs and text previews are drawn in a plugin-owned view frame. The view uses
  Studio's stylesheet and theme but stays inside its own rectangle. Workspace globals are not the
  view's globals: for an element inside a view, use `element.ownerDocument` and
  `element.ownerDocument.defaultView` for events, measuring and observers such as `ResizeObserver`.
- Moving a panel or editor tab to another dock or split reloads the view and remounts the React
  component. `useState` and other component-local state are lost; keep durable state in a module
  variable or `app.services.storage`.
- The frame's Content-Security-Policy blocks `eval`, `new Function`, string-form `setTimeout` /
  `setInterval` and network connections (`connect-src 'none'`). A dependency that needs these
  mechanisms must be replaced with a build that does not.
- Overlays that cover the window — selects, context menus, modals, confirmations, asset selectors,
  tooltips and word fields — are drawn by Studio in its own page. The author can always close a
  dialog with its close button or Escape; `onClose` is a notification, not a request to stay open.
  Studio also rate-limits notifications (five immediately, then one every five seconds, maximum
  2000 characters each) and limits how often scripted dialogs can open without a fresh author
  action.
- Keyboard focus follows author input, not timers. `focus()`, `autoFocus` and `select()` work only
  shortly after the author pressed or typed in the plugin's view. The hidden code frame never keeps
  focus.
- `navigator.clipboard.writeText` is available only shortly after an author action on the plugin;
  reading the clipboard is unavailable.
- `when` on actions, menu items and keybindings must be a string expression. Passing a function
  throws in a framed plugin. Use `app.services.ui.context.set(key, value)` to publish plugin-owned
  context values; `focus.area`, `focus.target` and `workspace.frozen` are read-only Studio keys.
- `resolveInput` in a blueprint node is not lazy: Studio evaluates every wired data input before
  calling `execute`, so every connected node runs even when the branch does not use its value.
- Disabling or uninstalling a framed plugin closes the editor tabs it opened. Built-in plugins run
  in the workspace page and may retain the author's visible tab state.
- Registration refusals during `setup` surface as a load failure; later refusals are written to the
  workspace console. The plugin's `localStorage` is scoped to its own origin and is not shared with
  the workspace or other plugins.
- `app.services.widgets` is read-only for a framed plugin: `get`, `list` and `has` inspect
  registered widget types, while `register` / `registerMany` throw. A third-party plugin cannot add
  a Studio editing surface for a new interface widget.

## `app.services` at a glance

| Service | Members |
|---|---|
| `storage` | `readJson<T>(namespace)` → `T \| null`, `writeJson(namespace, data)` |
| `workspace` | `frozen`, `freezeReason`, `onFreezeChange(listener)`, `registerReloader(reload)` |
| `assets` | `getMap()`, `list(type)`, `get(type, id)`, `fetch(asset)`, `createObjectUrl(asset)`, `revokeObjectUrl(url)` |
| `i18n` | `locale`, `onLocaleChange`, `formatNumber/Date/List`, `createTranslator(bundle)` |
| `ui.panels` | `register(panel)`, `registerMany`, `show(id)`, `hide(id)`, `toggle(id)`, `isVisible(id)` |
| `ui.actions` | `register(action)`, `registerMany`, `registerGroup(group)` |
| `ui.editors` | `open(tab, groupId?)`, `close(tabId, groupId?)` |
| `ui.keybindings` | `register(binding)`, `registerMany` |
| `ui.context` | `set(key, value)` |
| `ui.notifications` | `info`, `success`, `warning`, `error` |
| `widgets` | `get(type)`, `list()`, `has(type)`; `register` / `registerMany` are built-in only and throw in a framed plugin |
| `inlineTextEffects` | `register(def)`, `registerMany` |
| `blueprintNodes` | `register(def)`, `registerMany` (return `void`), `registerDynamicSelectOptionsSource(id, provider)`, `notifyDynamicSelectOptionsChanged()` |
| `story` | `listStories()`, `listScenes(storyId)`, `actions.register(reg)`, `actions.registerMany` |
| `references` | `list()`, `active()`, `onActiveChange(listener)`, `onQuote(listener)` |
| `voice` | `listUnits(locale?)` |
| `interface` | `listSurfaces()` (pages and layers), `listGlobalFns()` (functions in App logic) |
| `localization` | `listKeys()`, `registerWords(source)` |
| `textEditor` | `registerLanguage`, `registerPreview`, `registerAction` |
| `tests` | `protocolVersion`, `register(def)`, `registerMany` |
| `agent` | `registerTool(def)`, `registerTools(defs)` |

There is no `unregister` on any of them: call the cleanup that `register` returned.

## Storage

Project-level JSON, saved in the project (and therefore versioned and shared with the team).

```ts
const NS = `${app.plugin.id}.entries`;
const data = (await app.services.storage.readJson<{ version: 1; items: Item[] }>(NS)) ?? { version: 1, items: [] };
await app.services.storage.writeJson(NS, { version: 1, items });
```

- The namespace starts with the plugin id. `readJson` returns `null` when nothing was written; other
  failures throw. `writeJson` throws when the project is frozen or the write is refused.
- Put a `version` field in what you store, so a later plugin version can migrate it.
- **Register a reloader** if you keep the data in memory. Restoring an old version, unfreezing, an
  agent's undo or a teammate's change replaces the project's files; without a reloader the plugin
  keeps the stale copy and writes it back on the next edit:

```ts
const store = createStore(app);          // your own: load(), reload(), getData(), subscribe()
await store.load();
app.services.workspace.registerReloader(() => store.reload());
```

- Editor storage is **not** packaged into the game. Data the game needs goes in
  `contributes.runtimeData` and is read there with `app.game.data.readJson(namespace)`.

## Panels

```tsx
import { Dice5 } from "lucide-react";

const tr = app.services.i18n.createTranslator(MESSAGES);
app.services.ui.panels.register({
    id: `${app.plugin.id}.panel`,
    get title() { return tr.t("title"); },          // a getter follows the interface language
    icon: <Dice5 size={16} />,
    position: PanelPosition.Left,                     // Left | Right | Bottom
    component: () => <DicePanel app={app} />,
    defaultVisible: false,
    order: 700,
});
```

The icon is what the rail shows for the panel. The component fills the panel; build it with
`ui.Panel.*` and follow `plugin-ui-design.md`. `show(panelId)`, `hide(panelId)`, `toggle(panelId)`
and `isVisible(panelId)` control panel visibility without registering a second panel.

## Registered widgets are read-only for third-party plugins

`app.services.widgets.get(type)`, `list()` and `has(type)` return metadata for widget types already
registered by Studio or a built-in plugin. They do not return a module that can be extended, and
they do not provide an editor surface.

`app.services.widgets.register` and `registerMany` are available only to built-in plugins that run
in Studio's workspace page. A third-party framed plugin calls them at its own risk: the call throws.
Do not declare a new type in `contributes.widgets` or create a new widget inspector. Use a panel,
editor tab, blueprint node, story action, inline text effect or runtime overlay instead.

## Editor tabs

```tsx
app.services.ui.editors.open({
    id: `${app.plugin.id}.table`,
    title: tr.t("tableTitle"),
    icon: <Table size={14} />,
    component: ({ tabId, payload }) => <TableEditor app={app} payload={payload} />,
    payload: { entryId },
});
```

When a framed plugin is disabled or uninstalled, Studio closes the editor tabs it opened. Built-in
plugins may keep the author's visible tab state.

## Actions and keybindings

```ts
app.services.ui.actions.register({
    id: `${app.plugin.id}.roll`,
    label: tr.t("roll"),
    tooltip: tr.t("roll"),
    icon: <Dice5 size={14} />,
    onClick: () => roll(),
    order: 900,
});

app.services.ui.keybindings.register({
    id: `${app.plugin.id}.roll`,
    key: "mod+shift+r",          // mod = Cmd on macOS, Ctrl elsewhere. "cmd" means Meta everywhere.
    description: tr.t("roll"),
    handler: () => roll(),
});
```

`registerGroup({ id, label, items })` adds a menu with submenus and separators. `when` is a string
expression evaluated whenever Studio draws the action/menu or receives the keybinding; a function
throws in a framed plugin. `allowInEditable` controls whether a keybinding fires inside an editable
field. Avoid keys Studio already uses.

```ts
app.services.ui.actions.register({
    id: `${app.plugin.id}.export`,
    label: tr.t("export"),
    when: "focus.area == 'editor' && notes.hasSelection",
    onClick: () => exportNotes(),
});

app.services.ui.context.set("notes.hasSelection", true);
app.services.ui.context.set("notes.hasSelection", null); // clear the key
```

The expression language supports bare keys, `!`, `==`, `!=`, `&&`, `||` and parentheses. Values are
single- or double-quoted text, numbers or booleans; there are no function calls, property access or
arithmetic. Plugin-owned keys use letters, digits, `_` and `.`, start with a letter and are at most
64 characters; values are text (200 characters), numbers or booleans, and a plugin may own at most
64 keys. `focus.*`, `workspace.*` and `studio.*` are reserved.

Read-only Studio keys:

| Key | Value |
|---|---|
| `focus.area` | `left-panel`, `right-panel`, `bottom-panel`, `editor`, `editor-tabs`, `action-bar`, `dialog` or `none` |
| `focus.target` | Panel ID or editor tab ID in the focused area, absent when none |
| `workspace.frozen` | Whether the project is frozen |

The expression result is not returned to the plugin, so `when` cannot be used to discover the
author's focus.

## Internationalising the plugin's own UI

```ts
export const MESSAGES = {
    messages: {
        en: { title: "Dice", roll: "Roll", empty: "No dice", count: "{count} dice" },
        zh: { title: "骰子", roll: "掷骰", empty: "暂无骰子", count: "{count} 个骰子" },
        ja: { title: "ダイス", roll: "振る", empty: "ダイスはない", count: "ダイス {count} 個" },
    },
    fallbackLocale: "en",
};

const tr = app.services.i18n.createTranslator(MESSAGES);
tr.t("count", { count: 3 });
```

- `t()` reads the live interface locale on every call. In React, re-render on change:

```ts
function useTranslator(app: PluginApp) {
    const tr = useMemo(() => app.services.i18n.createTranslator(MESSAGES), [app]);
    const [, setLocale] = useState(app.services.i18n.locale);
    useEffect(() => {
        const cleanup = app.services.i18n.onLocaleChange(setLocale);
        return () => { void cleanup(); };
    }, [app]);
    return tr;
}
```

- Locale codes are matched exactly (`en`, `zh`, `ja`), with `fallbackLocale` behind them.
- Write the copy by the rules in `plugin-ui-design.md` section 9.
- Node and pin labels are translated differently: see `blueprint-nodes.md`.

## Assets

```ts
const images = app.services.assets.list(AssetType.Image);      // Image Audio Video JSON Blueprint Font Other
const url = await app.services.assets.createObjectUrl(asset);   // always a blob: URL
// ... <img src={url} /> ... then:
app.services.assets.revokeObjectUrl(url);
```

`fetch(asset)` returns the decoded data. Let the author pick with `ui.AssetSelector`. Show asset
names, never asset ids.

## Words a player reads, collected by the plugin's editor

When the plugin's panel lets the author type text a player will read (a menu label, an entry
title), hand it to the project's translation table:

```ts
app.services.localization.registerWords({
    list: () => store.getData().items.map(item => ({ id: `item.${item.id}.name`, text: item.name })),
    subscribe: listener => store.subscribe(listener),
});
```

Ids are the plugin's own stable ids (never the text itself). In the game, read the translation with
`app.game.locale.words(id, text)` (runtime capability `locale`). For a field where the author may
choose a translation key instead, use `ui.WordsField` (value `{ text, key }`).

## Story, interface and voice lookups

`story.listStories()` → `{ id, name }[]`; `story.listScenes(storyId)` → `Promise<{ id, name, storyId }[]>`;
`interface.listSurfaces()` → pages and layers `{ id, name }`; `interface.listGlobalFns()` →
`{ fnRef, name, params }[]`; `localization.listKeys()` → `{ name, sourceText }[]`;
`voice.listUnits(locale?)`. Use them to fill pickers; store ids, display names.

## Project references

`app.services.references` exposes the workspace's structured reference surface without granting
document writes:

```ts
const candidates = await app.services.references.list(); // PluginReferenceCandidate[]
const active = app.services.references.active();          // PluginReference | null
const stopActive = app.services.references.onActiveChange((reference) => { /* ... */ });
const stopQuote = app.services.references.onQuote((reference) => { /* ... */ });
```

A `PluginReference` names a project location with `kind` (`story`, `scene`, `line`, `surface`,
`component`, `blueprint`, `character`, `asset` or `text`), a one-line `name`, an optional stable
`path`, and kind-specific ids such as `storyId`, `sceneId`, `blockId`, `lineNumber`, `text`,
`surfaceId`, `componentId`, `blueprintId`, `characterId`, `assetId` or `assetType`. `list()` is the
catalogue behind a reference picker; `active()` follows the focused editor tab; `onQuote` receives
the core editors' "quote this row" gesture. Call the returned cleanup functions when done.

## Freeze

`app.services.workspace.frozen` / `freezeReason` (`revision`, `manual`, `merge`, `recovery`,
`live-session`, `taken-over`) / `onFreezeChange`. In React use `ui.useFreezeGuard()`
(plugin-ui-design.md section 8).

## Agent tools (MCP)

Let the AI agent connected to Studio drive the plugin. Declare in `contributes.agentTools`, then:

```ts
app.services.agent.registerTools([{
    name: `${app.plugin.id}.add_entry`,       // exposed as acme_dice_roller__add_entry
    title: "Add an entry",                    // ≤ 80 chars, shown in the author's agent log
    description: "Adds an entry ...",         // ≤ 1200 chars, written for the model
    inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"], additionalProperties: false },
    write: true,                              // must equal the manifest; any project change => true
    async handler(args) {
        // ... storage.writeJson ...
        return { text: "Added." };            // or a string; refuse with { error: { code, message, hint } }
    },
}]);
```

- The agent only reads `text` (and at most one image); put everything the model needs in it.
- `write: true` tools are refused when the author has not allowed writes, has paused the agent, or
  the project is frozen. Their `storage.writeJson` calls become one undo step, which calls your
  reloader.
- Optional `contributes.agentGuide`: a Markdown chapter served as `agent_guide {chapter:"plugin:<id>"}`.

## Tests

`app.services.tests.register(definition)` adds a check to Run ▸ Test; ids are declared in
`contributes.tests`. The full protocol (`TestDefinition`, `TestRunContext`, launching the game,
findings) is in the types exported from `narraleaf-studio/plugin` (`TestDefinition` and the
`Test*` types).

## Privileged file access

The only way out of the project. Every call is checked by the main process against the
permissions the author granted to this `pluginId@version`.

```ts
const result = await app.privileged.fs.requestRead("/abs/path/file.txt", "utf-8");
// result is RequestStatus<FsRequestResult<...>>: check the outer ok (permission/IPC), then the inner one (the file op)
```

Members: `stat`, `list`, `details`, `requestRead`, `requestReadRaw`, `requestWrite`,
`requestWriteRaw`, `ensureRegularFile`, `writeFileNoFollow`, `createDir`, `deleteFile`, `deleteDir`,
`rename`, `copyFile`, `copyDir`, `moveFile`, `moveDir`, `isFileExists`, `isDirExists`, `isFile`,
`isDir`, `hash`. Ask at runtime with `app.privileged.permissions.request(request)` when the folder
is the author's choice; declare `permissions[]` only for a fixed path.

## `app.privileged.agent`

`app.privileged.agent` contains the privileged network, secret and Studio-agent-tool facades. It is
not a top-level `app.privileged.network` or `app.privileged.secrets`; those capabilities are reached
through `app.privileged.agent.network` and `app.privileged.agent.secrets`. Every call is checked by
the main process against the plugin's granted capabilities:

| Capability | Facade | Use |
|---|---|---|
| `network.request` | `agent.network.request(request)`, `cancel(requestId)`, `onFrame(handler)` | Ask the main process to make a GET/POST request to an author-approved address. The request carries a `requestId`, `url`, `method`, optional headers/body and optional `auth` naming a sealed secret. Response frames arrive through `onFrame`; redirects are not followed. |
| `secrets.use` | `agent.secrets.list()`, `set({ name, label })`, `forget(name)` | Let the author enter a value in a Studio window. The plugin sees whether a secret is available, never the secret value. |
| `agentTools.call` | `agent.tools.list()`, `call({ name, args })`, `onAwaitingApproval(handler)`, `state()`, `setFullAccess(on)`, `cancel()` | Call Studio's agent tools. A `write: true` call is put to the author in Studio before it runs; calls are refused while the author paused agents, the project is frozen or the project is not trusted. |

Declare the needed capabilities in `permissions` as `{ "kind": "api", "capability": "..." }`.
`network.request`, `secrets.use` and `agentTools.call` are intended for a plugin that runs its own
agent; a normal panel or editor plugin should not request them. The privileged facade returns
`Promise<RequestStatus<...>>`; check both the outer transport/permission status and the inner result.
The built-in Sidekick plugin is the reference implementation.

## `app.privileged.storage`

`app.privileged.storage` keeps the plugin's own JSON documents on this machine, outside the
project and outside version control, keyed to the project the window has open. Declare
`permissions: [{ kind: "api", capability: "storage.use" }]`.

```ts
const ref = { namespace: "conversation", key: "current" };
await app.privileged.storage.write(ref, { version: 1 });  // any JSON value, at most 4 MB
const answered = await app.privileged.storage.read(ref);   // { found: false } | { found: true, value }
await app.privileged.storage.list("conversation");         // { keys: string[] }
await app.privileged.storage.remove(ref);                  // { removed: boolean }
```

A store belongs to one plugin and one project; a namespace holds at most 64 keys; namespace names
are at most 64 and keys at most 128 characters of `[A-Za-z0-9._-]`.
