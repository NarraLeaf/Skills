# Story authoring

Read this before writing or restructuring `Story`, `Scene`, `Character`, `Menu`, `Condition` or
persistent state.

## Mental model

- `Story` owns the story graph, its entry scene, persistent namespaces and services.
- `Scene` owns a background, an ordered action list and optional scene-local values.
- `Character` turns dialogue into actions; a character with a `null` name (or `Narrator`) is a
  narrator line.
- `Image`, `Sound`, `Menu`, `Condition` and `Control` produce actions that are executed in order
  when the scene runs.
- `Persistent` values live in the game store and are included in saves; `scene.local` is temporary
  and cleared when the scene exits.

Write story modules in TypeScript and export a `Story` instance. Keep `Story`, `Scene`, `Character`
and element instances at module or factory scope; do not create new story objects during render.

## Story and scenes

```ts
import { Character, Dissolve, Image, Scene, Story } from "narraleaf-react";

export const story = new Story("The Lantern Room");

const narra = new Character("Narra", { color: "#7dd3fc" });
const portrait = new Image({
  src: "/art/narra.webp",
  position: { xalign: 0.5, yalign: 0.42 },
  zoom: 0.72,
});

const arrival = new Scene("arrival", {
  background: "/art/room.webp",
});

const library = new Scene("library", {
  background: "/art/library.webp",
});

arrival.action([
  portrait.show({ duration: 500 }),
  narra.say("You made it before the rain."),
  arrival.jumpTo(library, { transition: new Dissolve({ duration: 400 }) }),
]);

library.action([
  portrait.show({ duration: 300 }),
  narra.say("The shelves remember every visitor."),
]);

story.entry(arrival);
```

Scene names must be unique and stable. `Scene.setBackground(source, transition)` changes a
background later; `scene.background` is the background `Image` element and supports image
methods such as `char(...)`.

## One action list per scene

Call `scene.action([...])` once, with actions in narrative order. Actions after a one-way
`jumpTo()` never run:

```ts
// Wrong: the jump disposes the scene, so the line below is unreachable.
scene.action([
  narra.say("Leaving now."),
  scene.jumpTo(nextScene),
  narra.say("This never appears."),
]);
```

For a call that should return to the caller when the target scene runs out of actions, use:

```ts
scene.action([
  narra.say("I will check the store room."),
  scene.jumpTo(storeRoom, { returnable: true }),
  narra.say("Nothing was there."),
]);
```

A plain `scene.jumpTo(next)` unloads the current scene. A returnable jump suspends it and resumes
its background music and scene-local state when the target finishes. A scene already on the call
stack cannot be called again.

The callback form gives a local name for the current scene and keeps the whole action list in one
place:

```ts
const room = new Scene("room").action((scene) => [
  scene.setBackground("/art/room-night.webp"),
  narra.say("The lights are out."),
]);
```

## Dialogue and styled words

```ts
import { Narrator, b, c, i, Word } from "narraleaf-react";

scene.action([
  Narrator.say("Rain taps against the window."),
  narra.say(["Take the ", b("red key"), ", not the ", c("blue one", "#60a5fa"), "."]),
  narra.say([i("Quietly"), ", she closes the door."]),
  narra.say`Hello, ${Word.bold("world")}.`,
  narra.say("Good morning.", { voice: "/voice/narra/good-morning.ogg" }),
  narra.say("Quest started.", { metadata: { event: "quest-start" } }),
]);
```

`Character.say()` also accepts a template literal, a `Sentence`, or an array containing strings,
`Word`s and pauses. `sentence` metadata is runtime-only and is not saved. Per-line options include
`voice`, `voiceId`, `color`, font properties, `avatar` and `metadata`; consult
`SentenceUserConfig` in the installed types for the full shape.

For dynamic text, use a persistent value's `.get(key)` / `.toWord(key)` or a function-backed
`Word`. For conditional text, use `persistent.conditional(condition, whenTrue, whenFalse)`.

### Registered word renderers

A `Word` can name a renderer by id instead of carrying a React component. Register it before the
line plays:

```tsx
import { registerWordRenderer, Word } from "narraleaf-react";

const release = registerWordRenderer("glossary", GlossaryTerm, {
  interactive: false,
});

scene.action([
  narra.say([new Word("以太浓度", { render: "glossary", data: { entry: "aether" } })]),
]);
```

`interactive` defaults to `true`, so the renderer receives clicks that would otherwise advance the
line. Set `interactive: false` for a purely visual effect so clicks continue to advance the dialogue.
Registering the same id again replaces the component, and `registerWordRenderer` returns a cleanup
function. `unregisterWordRenderer(id)` and `getWordRenderer(id)` are also exported. An unregistered
id falls back to plain text and logs one warning.

## Choices and conditions

```ts
import { Condition, Menu } from "narraleaf-react";

const player = story.createPersistent("player", {
  hasKey: false,
  courage: 0,
});

scene.action([
  Menu.prompt("Where should I go?")
    .choose("Open the locked door", [scene.jumpTo(vault)])
      .disableIf(player.isFalse("hasKey"))
    .choose("Go to the roof", [scene.jumpTo(roof)])
      .hideIf(player.equals("courage", 0)),

  Condition.If(player.evaluate("courage", (value) => value >= 2), [
    narra.say("You feel ready."),
  ]).ElseIf(player.isTrue("hasKey"), [
    narra.say("The key is warm in your pocket."),
  ]).Else([
    narra.say("Maybe later."),
  ]),
]);
```

`Menu.prompt(...)` sets the question; `Menu.choose(...)` creates a choice. Chain `.hideIf(...)`
or `.disableIf(...)` immediately after the choice it applies to, or use the positive
`showWhen(...)` / `enableWhen(...)` forms. `Condition.If(...)` takes one `.ElseIf(...)` per branch
and at most one final `.Else(...)`.

Use `equals`, `notEquals`, `isTrue`, `isFalse`, `isNotNull` or `evaluate` for single values. For
multiple values, pass a function receiving `{ $ }` and read a registered namespace through
`$("persistent:<name>")`.

## Persistent data and scene-local data

`story.createPersistent(namespace, defaults)` both constructs and registers the namespace:

```ts
const player = story.createPersistent("player", {
  name: "Alex",
  coins: 0,
  hasKey: false,
});

scene.action([
  player.set("coins", 50),
  player.set("coins", (coins) => coins + 10),
  player.assign({ hasKey: true }),
  narra.say`You have ${player.get("coins")} coins.`,
]);
```

If constructing `new Persistent(...)` directly, call `story.registerPersistent(persistent)` before
the story runs. Stored values may contain strings, numbers, booleans, `null`, `undefined`, plain
objects, arrays and `Date`; do not store class instances, functions, DOM nodes, symbols or cyclic
objects. Nesting is capped at 64 levels and cycles are rejected when saving.

`scene.local.set("visited", true)` stores a temporary value on the scene. It is cleared when the
scene exits. Use `Persistent` for anything that must survive a scene change or a save.

## Control and transitions

`Control` builds reusable sequencing actions:

```ts
import { Control } from "narraleaf-react";

scene.action([
  Control.sleep(500),
  Control.waitForClick(),
  Control.doAsync([sound.play(), portrait.show({ duration: 300 })]),
  Control.all([portrait.show(), sound.play()]),
]);
```

The public methods include `do`, `doAsync`, `any`, `all`, `allAsync`, `repeat`,
`whileLoop`, `breakLoop`, `sleep`, `waitForClick`, `label` and `jump`. Do not wrap a sequence of
steps that target the same element in parallel branches; use `Control.do([...])` inside one branch
when order matters.

Transitions are passed to `show`, `hide`, `char`, `setBackground` or `jumpTo`:

```ts
import { Dissolve, FadeIn } from "narraleaf-react";

portrait.show({ duration: 400, ease: "easeOut" });
scene.action([
  scene.setBackground("/art/room-night.webp", new Dissolve({ duration: 500 })),
  portrait.show({ duration: 400, ease: "easeOut" }),
]);
```

`Dissolve` takes `{ duration, easing? }`; `FadeIn` takes `{ duration, offset?, easing? }` with an
offset tuple `[x, y]`. If an old example passes a positional origin to `FadeIn` or a string
duration where an options object is expected, update it to the 1.5.1 signature.

## Imports and type-checking

Everything shown here is exported from the package root (`from "narraleaf-react"`). Use the
installed declarations if an API is not shown here:

```bash
rg "export.*(Menu|Condition|Persistent|Scene)" node_modules/narraleaf-react/dist/index.d.ts
```

Do not use `any` to silence a story type error. Usually the error means a value was mixed between
an action (`player.set(...)`) and a condition (`player.equals(...)`), or two action lists were
combined where one array is expected.
