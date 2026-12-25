# Blueprint nodes

A plugin node is one definition registered twice: the studio entry registers it for the palette,
the canvas and in-editor preview; the runtime entry registers the same object so it executes in Dev
Mode, Preview and the shipped game. Put the definitions in `src/nodes.ts` and import them from both
entries; that is the only way the two halves cannot drift.

```ts
// src/nodes.ts
import type { PluginBlueprintNodeDef } from "narraleaf-studio/plugin";
import { PLUGIN_ID } from "./plugin";

export function createNodes(): PluginBlueprintNodeDef[] {
    return [{
        type: `${PLUGIN_ID}.roll`,
        displayName: "Roll Dice",
        category: "Dice",
        keywords: ["dice", "random", "roll"],
        graphKinds: ["event", "macro"],
        isPure: false,
        pins: [
            { id: "in", kind: "input", semantic: "exec", label: "In" },
            { id: "sides", kind: "input", semantic: "data", valueType: "integer", label: "Sides", allowInlineLiteral: true },
            { id: "next", kind: "output", semantic: "exec", label: "Next" },
            { id: "result", kind: "output", semantic: "data", valueType: "integer", label: "Result" },
        ],
        inspectorParams: [
            { key: "count", label: "Count", kind: "number" },
        ],
        translations: NODE_TRANSLATIONS,
        execute: ctx => {
            const sides = Number(ctx.resolveInput?.("sides") ?? 6) || 6;
            const count = Number(ctx.params.count ?? 1) || 1;
            let total = 0;
            for (let i = 0; i < count; i++) total += 1 + Math.floor(Math.random() * sides);
            return { nextPort: "next", outputValues: { result: total } };
        },
    }];
}
```

```ts
// src/main.tsx                                 // src/runtime.ts
app.services.blueprintNodes.registerMany(createNodes());   app.game.blueprintNodes.registerMany(createNodes());
```

and in `manifest.json`: `"contributes": { "blueprintNodes": ["acme.dice-roller.roll"] }`.

## Definition fields

| Field | Meaning |
|---|---|
| `type` | `<plugin id>.<name>`, declared in `contributes.blueprintNodes`. Renaming it later breaks every saved graph (a major version). |
| `displayName`, `category`, `keywords` | Palette title, palette group, search words. English source text; see Translations. |
| `graphKinds` | Where it may be placed: `"event"` (event graphs), `"macro"`, `"function"`. Most action nodes: `["event", "macro"]`. |
| `isPure` | `false` for anything plugin code must execute. See "Pure nodes" below. |
| `isLatent` | `true` when `execute` awaits something long (a timer, a player choice); honour `ctx.signal`. |
| `pins` | `{ id, kind: "input" \| "output", semantic: "exec" \| "data", valueType?, label?, optional?, allowInlineLiteral?, assetName? }` |
| `inspectorParams` | Static values edited in the inspector: `{ key, label, kind, options?, dynamicOptionsSource?, emptyOptionLabel? }`. Kinds: `string`, `number`, `json`, `color`, `select`, `keyboardBinding`, `literal`, `variableRef`, `persistentVariableRef`, `sceneVariableRef`, `savedVariableRef`, `imageAsset`, `audioAsset`, `buttonCursor`. |
| `role` | Leave unset (`normal`). `"eventHead"` only for a widget's own event head (widgets-and-story.md). |
| `allowInBlueprintValueGraph` | Opt in to value bindings (see limits below). |
| `assetNames` | For nodes with string-like outputs: `"forward"` (output is part of an input), `"written"` (read from data written in the project, e.g. `runtimeData`), `"assembled"` (built at runtime; the default). Assembled strings flowing into an asset pin are reported, because the build cannot know which asset to package. |
| `translations` | `{ zh: { "Roll Dice": "掷骰子", ... }, ja: { ... } }` |

`scope` and `requiresHostApi` are not part of the plugin API; the host drops them.

Value types used on pins: `string`, `integer`, `float`, `boolean`, `json`, `any`, `array`,
`array<...>`, `struct:<id>`, `array<struct:<id>>`. Ask the live catalogue (`blueprint_node` over
MCP) for the exact names a built-in node uses when you need to match one.

## execute

```ts
execute(ctx) => { nextPort?, nextPorts?, outputValues? } | void | Promise<...>
```

`ctx` holds only:

| Member | Use |
|---|---|
| `params` | The inspector values. |
| `resolveInput?.(pinId)` | Read a data input pin, following its wire (or its inline literal). `undefined` when unwired. |
| `eventName`, `eventPayload` | The event being handled in an event graph. |
| `signal` | Aborted when the execution is cancelled (rollback, load). Stop and clean up. |
| `game` | The same capability-gated `app.game` the runtime `setup` received. |

- Return `nextPort` (the exec output to continue from) and `outputValues` keyed by output pin id.
- `resolveInput` is not lazy. In a framed plugin, Studio evaluates every wired data input before
  calling `execute`, and every connected node runs even when the current branch does not use its
  value.
- `ctx.game` domains exist only when declared in `contributes.runtimeCapabilities`, and **all of
  them are absent in the editor** (the node also runs there for preview). Always degrade:
  `await ctx.game.store?.set(key, value)`.
- There is no `hostAdapter`, no access to saves, localisation or the mixer except through declared
  `ctx.game` domains.

## Pure nodes cannot run plugin code

A pure node (`isPure: true`) has no exec pins; the host evaluates pure nodes with its own resolver,
which only knows built-in types, so a plugin pure node's `execute` is **never called**. A node that
produces a value is `isPure: false` with `in`/`next` exec pins and `outputValues` - the built-in
Gallery plugin's readers are written this way.

## Dynamic dropdowns

```ts
const sourceId = `${app.plugin.id}.items`;
app.services.blueprintNodes.registerDynamicSelectOptionsSource(sourceId, () =>
    store.getData().items.map(item => ({ value: item.id, label: item.name })));
// in the node: { key: "itemId", label: "Item", kind: "select", dynamicOptionsSource: sourceId }
// after the data changes:
app.services.blueprintNodes.notifyDynamicSelectOptionsChanged();
```

Studio entry only. Story actions can use the same source for their `params`.

## Rows: `structs`

When a node outputs records, declare their shape in the manifest so lists and Get Field know the
fields:

```json
"structs": [{ "id": "acme.shop.good", "name": "Shop item", "localized": { "zh": "商品", "ja": "商品" },
  "fields": [{ "key": "id", "type": "string" }, { "key": "price", "type": "number" }, { "key": "icon", "type": "image" }] }]
```

Pin: `{ id: "goods", kind: "output", semantic: "data", valueType: "array<struct:acme.shop.good>", label: "Goods" }`.
Field types: `string`, `number`, `boolean`, `image`, `color`, `json`.

## Translations

Node cards, the add-node menu and check results show `displayName`, `category`, pin labels,
inspector labels and option labels in the interface language through `translations`:

```ts
export const NODE_TRANSLATIONS = {
    zh: { "Roll Dice": "掷骰子", "Dice": "骰子", "Sides": "面数", "Result": "结果", "Count": "数量" },
    ja: { "Roll Dice": "ダイスを振る", "Dice": "ダイス", "Sides": "面数", "Result": "結果", "Count": "個数" },
};
```

- Keys are the **exact** English strings used in the definition; a mismatch silently shows English.
- Words Studio already translates (`In`, `Next`, `Count`, `Name` ...) keep Studio's translation.
- Editor only; the runtime ignores it. Plugin nodes show no description in the add-node menu.
- Same copy rules as the rest of the interface: zh without sentence-final 。.

## Value bindings

`allowInBlueprintValueGraph: true` lets the node appear in a widget property's value binding. The
binding re-runs only when the host's own dependencies change, never because the plugin's data
changed, and in the editor `ctx.game` is empty. For values that change with plugin data, have the
author use an event graph (for example Set List Content) instead.

## Versioning

- patch: fixes with no change to types, pins or params.
- minor: new nodes, new optional pins.
- major: renaming or removing a type or a pin, or changing what an existing node does to an
  existing graph. Studio marks missing nodes instead of dropping them, but the author must repair
  the project by hand.

## Story steps from nodes

An author can use plugin nodes inside a Blueprint line of a scene: the story waits for the whole
graph (latent nodes included) before the next line, and rollback or load aborts `ctx.signal`. When
the plugin's feature is naturally "one line of story", a story action (widgets-and-story.md) is the
friendlier shape.
