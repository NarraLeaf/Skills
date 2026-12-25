# manifest.json

`manifest.json` sits at the root of the installed plugin folder. Studio validates it at install and
at every load; the registry's CI runs a port of the same validator. **`contributes` is the single
source of truth for what a plugin can do**: install permissions are derived from it, and the
runtime API is gated by it.

```json
{
  "manifestVersion": 2,
  "id": "acme.dice-roller",
  "name": "Dice Roller",
  "version": "1.0.0",
  "description": "Roll dice from the story and branch on the result.",
  "localized": {
    "zh": { "name": "掷骰子", "description": "在剧情中掷骰子并按结果分支" },
    "ja": { "name": "ダイスロール", "description": "ストーリー中でダイスを振り、結果で分岐する" }
  },
  "publisher": "Acme",
  "icon": "icon.png",
  "entries": { "studio": "main.js", "runtime": "runtime.js" },
  "contributes": {
    "blueprintNodes": ["acme.dice-roller.roll"],
    "runtimeCapabilities": ["state.read", "state.write", "ui.overlay"]
  },
  "permissions": []
}
```

## Top-level fields

| Field | Rule |
|---|---|
| `manifestVersion` | Must be `2`. |
| `id` | `^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$`: lowercase, digits, `-`, at least one dot. Permanent. |
| `name` | Required. The plugin's identity in project files, build logs and `--build-plugin`; `localized` never replaces it there. |
| `version` | `x.y.z`, optional `-prerelease` / `+build`. Must equal `package.json` `version` (the packager checks). |
| `description`, `publisher` | Optional strings. |
| `localized` | `{ "<code>": { name?, description? } }`. Codes are Studio interface codes matched **exactly**: `en`, `zh`, `ja` (plus codes a language pack adds). `zh-CN` never matches. Each entry needs `name` or `description`. |
| `icon` | Optional relative path to a `.png`/`.webp`/`.jpg`/`.jpeg`, square, 64-512px, at most 512 KB. Must ship in the package (the template's `build.mjs` copies it). |
| `entries` | `{ studio?, runtime? }`, at least one. Relative paths inside the package; no `..`, no absolute paths, no `?`/`#`. The template maps `main.js` → `src/main.ts(x)`, `runtime.js` → `src/runtime.ts`. |
| `contributes` | See below. |
| `permissions` | Only `filesystem` and `api` may be written by hand. The other kinds are derived from `contributes` and **refused** if written here. Default `[]`. |

## `contributes`

Id lists (every value must start with `<plugin id>.`; registering an undeclared id throws at load):

| Key | What it declares |
|---|---|
| `blueprintNodes` | Node types registered in either entry |
| `widgets` | Built-in Studio widget types only. Third-party framed plugins cannot register an editor-side widget surface and should not declare new widget types. |
| `inlineTextEffects` | Dialogue text-effect ids |
| `runtimeData` | Storage namespaces the shipped game may read with `app.game.data.readJson` (editor storage is never packaged otherwise) |
| `tests` | Test ids registered with `app.services.tests` |
| `reservedSaveIds` | Save ids the plugin keeps for itself (hidden from `List Saves`) |

None of these lists asks the author for a permission. The install prompt is derived from exactly
six keys: `runtimeCapabilities`, `sidecars`, `buildDependencies`, `externalLinks`, `network` and
`agentTools`, plus the hand-written `permissions`.

Object-shaped keys:

| Key | Shape | Notes |
|---|---|---|
| `runtimeCapabilities` | subset of `store`, `events`, `state.read`, `state.write`, `saves.read`, `saves.write`, `ui.overlay`, `assets`, `locale`, `menu`, `story.compile`, `diagnostics`, `process.memory` | Needs a runtime entry. An undeclared domain is **absent** from `app.game`, not a throwing stub. Each addition re-prompts the author. |
| `externalLinks` | address patterns, e.g. `"https://store.example.com/*"`, `"steam://run/*"` | Needs a runtime entry. Enables `app.game.navigation.openExternal`. Shown by name at install. |
| `network` | `http(s)` patterns **with a path**: `"https://api.example.com/*"` (`https://api.example.com` alone is refused) | Needs a runtime entry. The game's CSP lets the runtime entry `fetch` these hosts; the project must also allow HTTP. |
| `sidecars` | `[{ id, kind: "executable" \| "node", transport: "jsonl", autostart: "onGameStart" \| "onRequest", startupTimeoutMs, shutdownTimeoutMs, restart: { maxRetries, backoffMs }, targets: { "<platform>": { entry, include, sha256 } } }]` | Needs a runtime entry. Desktop platforms only. Declaring one is the permission request. |
| `buildDependencies` | external binaries fetched, checked and cached at build time | Referenced from sidecar `include` with `dep:`. |
| `buildConfig` | `[{ key, label, description?, type: "text" \| "secret", scope: "global" \| "variant" \| "platform" \| "variant-platform", platforms?, required? }]` | Values the author fills in before building; read in the game with `app.game.config.get(key)`. No permission, no registration API. |
| `widgetText` | `{ "<widget type>": [{ prop, keyProp?, label?, localized?, multiline? }] }` | Built-in Studio widgets only. The props that hold words a player reads; Studio edits, translates and resolves them, and the renderer reads `element.props[prop]`. |
| `structs` | `[{ id, name, localized?, fields: [{ key, type: "string" \| "number" \| "boolean" \| "image" \| "color" \| "json" }] }]` | Row shapes for node outputs (`array<struct:<id>>`). |
| `agentTools` | `[{ name, write }]` | Tool names start with the plugin id, `[a-z0-9_.-]`. `write` must match the registration. Needs a studio entry. |
| `agentGuide` | relative path to a Markdown file | Served as `agent_guide {chapter:"plugin:<id>"}`. Must ship in the package. |
| `locales` | language-pack descriptors | For Studio interface language packs. |

Unknown `contributes` keys are refused by Studio's installer. `scripts/check-plugin.mjs` is an
auxiliary check and does not validate the complete manifest schema, including unknown
`contributes` keys; install validation in Studio is authoritative.

## Hand-written permissions

```json
"permissions": [
  { "kind": "filesystem", "path": "/absolute/path", "mode": "read", "recursive": true },
  { "kind": "api", "capability": "bash.execute" }
]
```

- `filesystem`: a real absolute path, `mode` `read` / `write` / `readwrite`. Used by
  `app.privileged.fs.*` from the studio entry. Ask only for what the feature needs; the path is
  machine-specific, so prefer runtime requests (`app.privileged.permissions.request`) over a
  hard-coded path when the folder is the author's choice.
- `api`: the plugin-facing capabilities are `bash.execute`, `network.request`, `secrets.use`,
  `agentTools.call` and `storage.use`. `bash.execute` currently returns not implemented. The
  `network.request`, `secrets.use` and `agentTools.call` capabilities belong to
  `app.privileged.agent`; `storage.use` belongs to `app.privileged.storage`. The `plugin.*`
  capabilities are Studio's own; never declare them.

## How permissions are re-asked

Studio records what the author approved. An update that asks for **no more** than before keeps the
grant silently, whatever its version number; an update that adds a runtime capability, a sidecar, a
build dependency, a link pattern, a network host, an agent tool (or turns a reading tool into a
writing one) or a hand-written permission asks again. Declining disables the plugin.

## Two locale code systems

- `manifest.json` `localized`: Studio interface codes, exact match (`zh`, `ja`).
- `package.json` `narraleaf.locales` (read by the registry's `register.mjs --from-package`) and
  the registry's `plugin.json` `locales`: BCP-47 tags for the store listing (`zh-CN`).

Write both when the plugin is published; they are read by different programs.
