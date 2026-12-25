---
name: narraleaf-react
description: Build, integrate, customize, save and verify interactive stories and visual novels in React with narraleaf-react 1.5.1 - React 19 and Motion 11 setup, GameProviders, Player lifecycle, Story/Scene/Character/Image/Menu/Sound APIs, custom dialogs and menus, persistent data, serialize/deserialize saves, custom preload strategies, parallax layers, word renderers, captureImage, cache statistics and browser verification. Use when working in a React or Next.js app that imports narraleaf-react, mentions GameProviders, Player, Story, Scene, Dialog, GameMenu or SavedGame, or when the user asks to embed or build a web visual novel in React instead of NarraLeaf Studio.
---

# Build with NarraLeaf React

NarraLeaf React (`narraleaf-react`) is a React player framework for interactive stories and visual
novels. It runs inside a React 19 application, exposes a typed TypeScript story API, and lets the
host own the surrounding page, UI, state, storage and deployment.

This skill is for making, changing, debugging or verifying a **React/Next.js web application** with
`narraleaf-react`. Use `narraleaf-make-game` instead when the user wants to edit a project inside
NarraLeaf Studio, and `narraleaf-make-plugin` when the user wants to build a NarraLeaf Studio
plugin. NarraLeaf React is not a visual editor and does not package desktop or mobile installers.

This file is the order of work. Read a reference chapter before the step that needs it, not all at
once.

| Chapter | Read it before | File |
|---|---|---|
| Installation and project setup | step 1, choosing dependencies and the client boundary | `references/installation-and-project.md` |
| Story authoring | step 3, writing `Story`, `Scene`, characters, choices and conditions | `references/story-authoring.md` |
| Player and custom UI | step 4, wiring `GameProviders`, `Player`, dialogs and menus | `references/player-and-ui.md` |
| State, saves and preferences | step 5, adding `Persistent`, saves, settings or audio buses | `references/state-saves-and-preferences.md` |
| Media and preloading | step 4-5, adding images, audio, voice, video or preload tuning | `references/media-and-preload.md` |
| Build and verify | step 6, type-checking, building and browser testing | `references/verify-and-ship.md` |
| Troubleshooting | any error or unexpected runtime behaviour | `references/troubleshooting.md` |

Scripts (Node.js 18+, run them with the path to this skill folder):

| Script | Does |
|---|---|
| `scripts/scaffold.mjs` | Copies the bundled Vite + React 19 + TypeScript starter to a new folder |
| `scripts/check-project.mjs` | Checks package versions, client boundaries, removed APIs and required wiring |

Template: `assets/template/` is the `narraleaf-react` 1.5.1 Vite starter. It is deliberately
smaller and newer than `nlr-skeleton@0.0.7`, which still pins `narraleaf-react@0.9` and uses removed
`GameConfig` fields. Do not use `nlr-skeleton` for a new project; scaffold from this template or
integrate `narraleaf-react` 1.5.1 into the existing application.

## Ground rules

1. **Never guess an API.** Use what the installed `narraleaf-react` types export, the reference
   chapters here, and the current documentation at
   <https://www.narraleaf.com/docs/narraleaf-react>. The old `react.narraleaf.com` site is
   deprecated. Do not copy old tutorials without checking the 1.5.1 types.
2. **Match the runtime.** `narraleaf-react` 1.5.1 requires React 19+, React DOM 19+, and Motion
   11.x (`motion@11`). It is browser-only; in Next.js App Router, every component that renders
   `GameProviders`, `Player` or a player hook needs a `"use client"` boundary. Do not create a
   second React root for the player.
3. **Create `Game` once and wrap `Player`.** Construct `new Game({...})` outside render (module
   scope) or once with `useState(() => new Game({...}))`. Put `GameProviders` above `Player` and all
   player hooks. Start the story from `Player.onReady` with `liveGame.newGame()`; hide an outer
   loading overlay on `onFirstSceneReady`, not on `onPreloadComplete`.
4. **One action list per scene.** Call `scene.action([...])` once. Actions run top to bottom. A
   one-way `scene.jumpTo(next)` disposes the current scene, so anything after it is unreachable; use
   `{ returnable: true }` for a call that resumes the caller, or put the jump last.
5. **Do not use removed configuration.** `GameConfig` no longer owns default dialog, nametag, menu
   or text colors/fonts. Set defaults on `Dialog`, `Nametag`, `Texts`, `GameMenu` and `Item`, and
   configure the components through `dialog`, `menu`, `notification` and `nvlDialog`.
6. **The host owns persistence.** `liveGame.serialize()` returns a `SavedGame`; pass it back to
   `liveGame.deserialize(save, { requireMatchingStory: true })` after validating it. Storage, auth,
   cross-device sync and migration belong to the host application. Preferences are separate from
   saves and must be exported/imported explicitly.
7. **Do not invent assets or overwrite the user's work.** Use real project files where they exist
   and small placeholders only where the user asked for a starter. Keep changes inside the target
   project and preserve its framework, routing, styling and package manager.
8. **Verify before claiming success.** Run the project's type-check and production build, run
   `scripts/check-project.mjs`, and load the built app in a browser to exercise the story. A clean
   type-check alone does not prove the player rendered or a choice worked.
9. **Say what you are about to do** before scaffolding, rewriting a story or changing the player
   shell, and report what you verified afterwards.

## Step 0 - Confirm the surface and inspect the project

Check that the task is a `narraleaf-react` web application, not a Studio project. Inspect the
project's `package.json`, framework (Vite, Next.js, another React bundler), TypeScript config,
existing story/UI modules and asset pipeline. Do not replace the framework or styling setup just
because this skill has a Vite template.

Note the React, React DOM, Motion and `narraleaf-react` versions already installed. If the project
is on React 18 or Motion 12, stop and tell the user which upgrade is required before writing code.

## Step 1 - Install and establish the client boundary

For an existing app, follow `references/installation-and-project.md`:

```bash
npm install narraleaf-react motion@11
```

Use the project's package manager instead of npm when it has a lockfile. Confirm React and React DOM
are 19+. For Next.js, put `GameProviders`, `Player` and every hook consumer in a `"use client"`
component; keep the page/layout server shell separate.

For a new project, either scaffold with this skill:

```bash
node <skill>/scripts/scaffold.mjs --dir ./my-novel --name "My Novel"
cd my-novel
npm install
```

or copy `assets/template/` by hand. The template includes a working story, custom dialog, custom
menu, save/load controls and a loading/error shell. New projects must not use `nlr-skeleton@0.0.7`:
it pins `narraleaf-react@0.9` and removed configuration fields. Existing skeleton projects should
migrate to `narraleaf-react` 1.5.1 as described in `references/troubleshooting.md`.

## Step 2 - Plan the story and UI before editing

Write a short plan in the chat:

- **Entry point**: where `Game`, `GameProviders` and `Player` live, and which component owns each.
- **Story modules**: scenes, characters, persistent namespaces and the branching shape.
- **UI**: whether the default dialog/menu is enough or a custom dialog/menu/notification/NVL
  component is replacing it.
- **Assets**: image, audio and voice URLs, and whether the preloader can discover them.
- **Host state**: whether saves are local-only or go to IndexedDB/a server; where preferences and
  audio volumes are stored.
- **Verification**: which routes and branches you will click through in the browser.

Read `references/story-authoring.md` before writing scene files and
`references/player-and-ui.md` before writing TSX player UI.

## Step 3 - Write the story

Keep the story in a dedicated module (for example `src/story.ts` or `src/lib/story.ts`). Build it in
this order:

1. Create `new Story("...")` and each `new Scene("unique-name", { background })`.
2. Create `Character` instances and `Image` elements, with explicit positions and sizes for the
   stage resolution chosen in `GameConfig`.
3. Register persistent state with `story.createPersistent("player", {...})` before using it.
4. Add one `scene.action([...])` per scene. Put dialogue, images, sound, choices and conditions in
   narrative order.
5. Use `Menu.prompt(...).choose(...)`, `Condition.If(...).ElseIf(...).Else(...)`, and
   `scene.jumpTo(...)` for branches.
6. Export `story` and attach the entry scene with `story.entry(firstScene)`.
7. Register custom `Word` renderers before their first line plays, and use `Layer` or
   `Scene.backgroundLayerParallax` for parallax.

Use imported asset URLs (`import bg from "./bg.webp"`) or public `/assets/...` URLs consistently
with the bundler. Keep scene names unique and stable: saves use the story hash and scene identity.

Read `references/media-and-preload.md` when adding images, BGM, sound effects, voice maps,
videos, parallax layers or a custom preload strategy. Do not mix static `src` and tag/layer
definitions on the same `Image`.

## Step 4 - Wire the player and UI

Set up the runtime in a client component:

```tsx
const [game] = useState(() => new Game({
  width: 1280,
  height: 720,
  aspectRatio: 16 / 9,
  dialog: GameDialog,
  menu: GameMenu,
}));
```

Then render `GameProviders` with the `game` and `Player` with the story. Follow
`references/player-and-ui.md` for the exact lifecycle contract:

- `onReady` starts the game with `liveGame.newGame()`.
- `onPreloadComplete` fires when initial preload finishes, **before** the game is entered.
- `onFirstSceneReady` fires after the first scene is mounted and painted; hide an outer loading
  screen there.
- `onError` receives `(error, errorInfo)`; surface a useful fallback instead of a blank player.

For save-slot thumbnails, call `liveGame.captureImage(...)`. For a backlog or history UI, use
`liveGame.getHistory()`, `getFuture()`, `restoreToHistory()`, `undo()` and `redo()`; each `say`
entry carries the avatar URL shown for that line.

When a custom dialog, menu, notification or NVL component is needed, read
`references/player-and-ui.md` in full. Style with the host app's CSS/Tailwind system, keep text
readable at the configured stage size, allow pointer events only on interactive controls, and do
not rely on the removed `defaultTextColor`, `defaultMenuChoiceColor` or `defaultNametagColor`
fields.

## Step 5 - Add state, saves and preferences

Persistent story values are created with `story.createPersistent()` and changed with story actions
(`set`, `assign`). Temporary scene values use `scene.local`. Saves serialize the whole runtime,
not only one namespace.

Read `references/state-saves-and-preferences.md` before implementing save/load or a settings panel.
Always validate parsed storage/network data, catch errors and restrict restored saves to the
current story when the format may have changed:

```ts
liveGame.deserialize(savedGame, { requireMatchingStory: true });
```

Keep player preferences (`cps`, `autoForward`, volumes, skip settings) in
`game.preference`; export/import them separately from `SavedGame`. If the game declares
`audioBuses`, persist their player-controlled volumes through `game.audioBuses.getVolumes()` and
`setVolumes()`.

## Step 6 - Build, check and run in a browser

Follow `references/verify-and-ship.md`:

```bash
npm run typecheck
npm run build
node <skill>/scripts/check-project.mjs .
```

Then serve the production build (`npm run preview` for Vite, `npm run start` after `npm run build`
for Next) and test it in a real browser:

1. Load the page with no console errors, blank stage or missing asset request.
2. Advance through dialogue and confirm the first scene paints after preload.
3. Select at least one choice, follow a branch and verify persistent values affect later lines.
4. Exercise a save/load control if the project has one; confirm a corrupt save and a mismatched
   story hash fail safely.
5. Resize to a narrow mobile viewport and a desktop viewport; check there is no page-level
   horizontal overflow and choices remain usable.
6. Check keyboard focus, reduced-motion behaviour and readable contrast where the host UI supports
   accessibility.

If anything fails, read `references/troubleshooting.md`; do not work around a type error by using
`any` or by deleting the player shell.

## Step 7 - Ship in the host application

NarraLeaf React produces a normal web application bundle. Deploy it with the host's existing
static/SSR pipeline and asset base path; there is no NarraLeaf standalone installer step. Keep large
images/audio in the app's asset pipeline, set cache headers at the host, and make sure public asset
paths respect the deployment base URL. Report any feature the framework does not provide (visual
editor, desktop packaging, account system, cloud sync).

## Finishing

Tell the user briefly:

- what story, scenes and UI were added or changed;
- the exact commands you ran and what passed (type-check, build, static check, browser smoke test);
- how to run it (`npm run dev` or the project's existing command);
- any placeholder assets, unsupported request or manual follow-up left.

## Documentation

The current public reference is <https://www.narraleaf.com/docs/narraleaf-react>. The site also
exports `/llms.txt` and `/llms-full.txt` for agent context. Where this skill and the installed
`narraleaf-react` types disagree, the installed types win.
