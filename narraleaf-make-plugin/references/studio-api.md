# Studio entry API (`narraleaf-studio/plugin`)

Checked against NarraLeaf Studio 1.9 (`src/renderer/plugin/index.ts`). The types in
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
- Every id a plugin registers (panel, action, keybinding, widget, node, story action, text-editor
  contribution, storage namespace, dynamic option source, test) starts with `${app.plugin.id}.`.
- `app.plugin` is `{ id, name?, version?, publisher? }`; `app.manifest` the validated manifest.
- Never import `@/...`, Electron, Node built-ins, or call `getInterface()`. They do not exist for a
  plugin.

## `app.services` at a glance

| Service | Members |
|---|---|
| `storage` | `readJson<T>(namespace)` → `T \| null`, `writeJson(namespace, data)` |
| `workspace` | `frozen`, `freezeReason`, `onFreezeChange(listener)`, `registerReloader(reload)` |
| `assets` | `getMap()`, `list(type)`, `get(type, id)`, `fetch(asset)`, `createObjectUrl(asset)`, `revokeObjectUrl(url)` |
| `i18n` | `locale`, `onLocaleChange`, `formatNumber/Date/List`, `createTranslator(bundle)` |
| `ui.panels` | `register(panel)`, `registerMany` |
| `ui.actions` | `register(action)`, `registerMany`, `registerGroup(group)` |
| `ui.editors` | `open(tab, groupId?)`, `close(tabId, groupId?)` |
| `ui.keybindings` | `register(binding)`, `registerMany` |
| `ui.notifications` | `info`, `success`, `warning`, `error` |
| `widgets` | `register(module)`, `registerMany`, `get(type)`, `list()`, `has(type)` |
| `inlineTextEffects` | `register(def)`, `registerMany` |
| `blueprintNodes` | `register(def)`, `registerMany` (return `void`), `registerDynamicSelectOptionsSource(id, provider)`, `notifyDynamicSelectOptionsChanged()` |
| `story` | `listStories()`, `listScenes(storyId)`, `actions.register(reg)`, `actions.registerMany` |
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
`ui.Panel.*` and follow `plugin-ui-design.md`.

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

Open tabs are not closed when the plugin unloads (they are the author's view).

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

`registerGroup({ id, label, items })` adds a menu with submenus and separators. A keybinding takes
`when(context)` and `allowInEditable` to control where it fires; avoid keys Studio already uses.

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

## Machine-local storage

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
