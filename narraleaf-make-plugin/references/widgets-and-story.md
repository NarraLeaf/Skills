# Widgets, story commands, text effects and the text editor

## Interface widgets

A widget type is something the author places on a page in the interface editor. The studio entry
registers the authoring half (palette entry, canvas drawing, inspector); the runtime entry registers
the game's renderer. Both are declared in `contributes.widgets`.

```tsx
// src/badge.tsx - shared by both entries
import type { RuntimeWidgetRendererProps } from "narraleaf-studio/runtime";

export function BadgeRenderer({ element }: RuntimeWidgetRendererProps) {
    const label = typeof element.props?.label === "string" ? element.props.label : "";
    const color = typeof element.props?.color === "string" ? element.props.color : "#40a8c4";
    return (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
                      borderRadius: 999, background: color, color: "#fff", font: "600 20px sans-serif" }}>
            {label}
        </div>
    );
}
```

```tsx
// src/main.tsx
import { BadgeCheck } from "lucide-react";
app.services.widgets.register({
    type: `${PLUGIN_ID}.badge`,
    displayName: "Badge",
    icon: BadgeCheck,                         // a lucide component, not an element
    createDefaultElement: () => ({ name: "Badge", layout: { x: 0, y: 0, width: 240, height: 64 }, props: { label: "", color: "#40a8c4" } }),
    render: BadgeRenderer,
    createInspector: ({ element }) => ({
        id: `${PLUGIN_ID}.badge.inspector`,
        fields: [{
            id: "badge.color", type: "text", label: "Color",
            getValue: data => String(data.element.props?.color ?? ""),
            setValue: (data, value) => data.documentService.updateElementProps(data.element.id, { color: value }),
        }],
    }),
});

// src/runtime.ts
app.game.widgets.register({ type: `${PLUGIN_ID}.badge`, render: BadgeRenderer });
```

```json
"contributes": {
  "widgets": ["acme.badges.badge"],
  "widgetText": { "acme.badges.badge": [{ "prop": "label", "label": "Label", "localized": { "zh": "文字", "ja": "テキスト" } }] }
}
```

Rules:

- `render` receives `RuntimeWidgetRendererProps` in **both** places (canvas and game): `element`
  (its `props`, `layout`, `extra`), `surface`, `document`, `children`, `listItemScope`,
  `runtimeData`, and in the game only `dispatchEvent` and `game`. No host adapter. One function
  serves both entries.
- It draws game UI: size to the box, use inline styles or classes present in **both**
  `runtime.txt` and `workspace.txt`, and take colours from props, not Studio tokens
  (plugin-ui-design.md, "Game-side drawing").
- **Words a player reads go in `widgetText`.** Studio then adds the text fields to the inspector
  (direct text or translation key), translates them, and hands `render` the words already in the
  player's language in `element.props[prop]`. Do not write your own inspector field for them, and
  never resolve keys in the renderer.
- Inspector fields (`createInspector`) use Studio's property framework: `text`, `textarea`,
  `number` (`min`, `max`, `step`), `toggle`, `select` (`options`), and others; each has
  `getValue(data)` and `setValue(data, value)`, where `data` is `{ element, elements,
  documentService, surfaceId }`. Write through `documentService.updateElementProps / Extra / Layout`.
  Field labels follow the copy rules.
- Plugin widgets appear in the insert panel's overflow menu, labelled with the plugin's name.
- When the plugin is missing, elements stay in the document and show as "unknown widget"; never
  build a fallback of your own. A `render` that throws shows "widget failed to draw" for that
  element only.
- `acceptsChildren: true` makes it a container (render `children` inside your box).
  `partSlots: ["track", "thumb"]` makes it hold only parts it creates itself in
  `createDefaultChildElements` (each child sets `extra: { partSlot }`).

### Widget events into the author's blueprint

```ts
// shared.ts
import type { WidgetLogicApi } from "narraleaf-studio/runtime";
export const RATING_LOGIC: WidgetLogicApi = {
    supportsPrivateBlueprint: true,
    events: [
        { id: "mouseClick", displayName: "Mouse click", dispatchKind: "interaction", headNodeTypes: ["blueprint.event.head.mouseClick"] },
        { id: "rated", displayName: "Rated", dispatchKind: "interaction", headNodeTypes: [`${PLUGIN_ID}.onRated`] },
    ],
    commands: [], readableState: [], writableProps: [],
};
export const ON_RATED = {
    type: `${PLUGIN_ID}.onRated`, displayName: "On Rated", category: "Events",
    graphKinds: ["event"], isPure: false, role: "eventHead",
    pins: [
        { id: "then", kind: "output", semantic: "exec", label: "Then" },
        { id: "stars", kind: "output", semantic: "data", valueType: "integer", label: "Stars" },
    ],
    execute: () => ({ nextPort: "then" }),
};
// in render: props.dispatchEvent?.("rated", { stars: 4 });
```

- Put `logicApi` on **both** registrations (`widgets.register` and `app.game.widgets.register`) and
  register the head node in **both** entries; declare it in `contributes.blueprintNodes`. Missing
  either half: the editor looks fine and the game never starts the graph.
- Head output pins read the payload field of the same name.
- Pointer, init and page events of `logicApi` are dispatched by the host; only events the widget
  alone knows about need `dispatchEvent`. Key, broadcast and window events arrive without declaring.
- Event ids must be identifiers (`rated`), since script layers export them as `onRated`.
- `dispatchEvent` is a new function every render; call it from handlers, keep it in a ref for effects.

## Story commands (story actions)

A line the author inserts into a scene, from the Action Creator or by typing `/word`.

```tsx
// src/main.tsx
const ACTION_ID = `${PLUGIN_ID}.roll`;
app.services.story.actions.register({
    id: ACTION_ID,
    label: tr.t("rollLine"),                          // shown in the Action Creator (Tools)
    keywords: ["roll", "dice"],                       // typed commands, any interface language, one word each
    createBlock: ({ generateId, initialText }) => ({
        id: generateId(), kind: "action", parentId: null, childrenIds: [],
        payload: { action: "plugin", pluginId: PLUGIN_ID, actionId: ACTION_ID, params: { variable: initialText?.trim() || "" , sides: 6 } },
    }),
    describe: params => `${tr.t("rollLine")} d${params.sides ?? 6} → ${params.variable || "…"}`,
    params: [
        { key: "variable", label: tr.t("resultVariable"), kind: "string" },
        { key: "sides", label: tr.t("sides"), kind: "number" },
    ],
});

// src/runtime.ts
app.game.storyActions.register({
    id: `${PLUGIN_ID}.roll`,
    async run({ params, signal, game }) {
        const sides = Number(params.sides) || 6;
        const value = 1 + Math.floor(Math.random() * sides);
        if (typeof params.variable === "string" && params.variable) {
            game.state?.set?.("saved", params.variable, value);   // needs state.read + state.write
        }
    },
});
```

- The story **waits** for `run`'s promise. A throw is logged and the story continues.
- Rollback past the line, or loading a save while it waits, aborts `signal`: remove anything drawn
  and stop. A save made while waiting re-runs the line on load, so `run` must start from zero.
- Skip mode stops at the line, like a choice.
- `params` kinds for the scene inspector: `string`, `number`, `select` (`options` or
  `dynamicOptionsSource`, shared with blueprint nodes).
- A `{ action: "plugin" }` line makes the project depend on the plugin. `createBlock` may instead
  return standard story blocks (dialogue, a blueprint line...), which need no plugin afterwards.
- No manifest declaration for story actions; the line carries the plugin id.

### A mini-game inside the story

The overlay + story action pattern: `run` mounts an overlay, resolves when the player finishes, and
writes the result into an author variable.

```tsx
async run({ params, signal, game }) {
    if (!game.ui) return;                                    // ui.overlay not declared or unavailable
    const result = await new Promise<string>(resolve => {
        const unmount = game.ui!.overlay.mount(() => <RockPaperScissors onDone={choice => { unmount(); resolve(choice); }} />);
        signal.addEventListener("abort", () => { unmount(); resolve(""); }, { once: true });
    });
    if (result && typeof params.variable === "string") game.state?.set?.("saved", params.variable, result);
}
```

Capabilities: `["ui.overlay", "state.read", "state.write"]`. The overlay draws game UI (author's
style, inline styles, `runtime.txt` classes). The NarraLeaf docs' rock-paper-scissors tutorial is
this pattern end to end: https://narraleaf.com/docs/studio/plugin/rock-paper-scissors

## Inline text effects

Per-span effects on dialogue text (shake, wave). Declare ids in `contributes.inlineTextEffects`.

```ts
// studio
app.services.inlineTextEffects.register({
    id: `${PLUGIN_ID}.wave`,
    get label() { return tr.t("wave"); },
    params: [{ key: "height", get label() { return tr.t("height"); }, min: 1, max: 20, step: 1, default: 6 }],
});
// runtime
app.game.inlineTextEffects.register({ id: `${PLUGIN_ID}.wave`, render: WaveText });
```

- The render component gets `children` (the engine's laid-out text, with ruby and reveal already
  handled: render it to keep them), `text`, `fullText`, `revealed`, `done`, `hasRuby`, `params`
  (only non-default values).
- Numeric params only; `default` within `min`..`max`. The editor shows a dashed underline; the
  effect plays only in the game. Script View writes `{fx <id> height=10}…{/fx}`.
- Text with an effect does not catch clicks unless registered with `interactive: true`.

## Text editor contributions

For text assets (`.md`, `.txt`, `.ini` ...) opened in Studio's text editor. No manifest entry.

```ts
app.services.textEditor.registerLanguage({ id: `${PLUGIN_ID}.mermaid`, extensions: ["mmd"], monarch: { tokenizer: { root: [[/^graph\b/, "keyword"]] } } });
app.services.textEditor.registerPreview({ id: `${PLUGIN_ID}.md-preview`, extensions: ["md"], title: "Preview", component: ({ text, active }) => <MarkdownPreview text={text} animate={active} /> });
app.services.textEditor.registerAction({ id: `${PLUGIN_ID}.format`, title: "Format", extensions: ["md"], run: ctx => ctx.setText(format(ctx.getText())) });
```

The preview and action controls appear only for documents whose extension matches; a frozen
project disables actions but keeps previews. `setText` is undoable and autosaves like typing.
