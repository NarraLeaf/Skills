# Widgets, story commands, text effects and the text editor

## Interface widgets are built-in only

A Studio interface widget type has two halves: the editor-side authoring surface (insert entry,
canvas rendering, inspector) and the runtime renderer. The editor half is drawn in Studio's own
workspace page and is available only to built-in plugins that ship with Studio. A third-party
plugin's studio entry runs in its own frame and cannot register that editing surface.

- `app.services.widgets.get(type)`, `list()` and `has(type)` are read-only metadata queries. They
  tell a plugin which widget types Studio already knows about; they do not return an extendable
  module or grant access to the workspace React tree.
- `app.services.widgets.register` and `registerMany` throw in a third-party framed plugin. Do not
  add a `contributes.widgets` type, a widget inspector, a canvas renderer or a `widgetText` entry
  to a third-party plugin.
- `app.game.widgets.register` in the runtime entry only completes a type whose editor-side half is
  already registered by a built-in Studio plugin. It is not a way to add a new interface widget.
- For a third-party plugin, use a panel or editor tab for authoring UI, a blueprint node or story
  action for logic, an inline text effect for dialogue text, and `app.game.ui.overlay.mount` or a
  runtime event for game-side UI.

Built-in Studio plugin development is documented in Studio's own `docs/create-plugin.md`; this
third-party skill deliberately does not include a widget-registration example because that API is
not available to the plugins it scaffolds.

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
