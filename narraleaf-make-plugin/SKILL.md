---
name: narraleaf-make-plugin
description: Make a NarraLeaf Studio 2.0.0 plugin from a one-sentence request - understand what the author wants, map it onto the plugin API (panels, editor tabs, blueprint nodes, story commands, text effects, game events, agent tools, and read-only widget inspection), scaffold the repository, write it, build and check it, have it installed, and publish it to the plugin store. Any plugin GUI is built to Studio's own design system, which this skill carries. Use when the user wants to create, extend, fix, package or publish a NarraLeaf Studio plugin, mentions narraleaf-studio/plugin, narraleaf-studio/runtime, definePlugin, manifest.json contributes, or the NarraLeaf plugin registry.
---

# Make a NarraLeaf Studio plugin

NarraLeaf Studio is a desktop visual-novel editor. A plugin adds to it: editor UI (panels, editor
tabs, actions), things authors place or write (blueprint nodes, story commands, text effects),
behaviour inside the game, and tools for AI agents. A third-party plugin runs its studio entry in a
framed runtime and cannot add interface widgets or reach the workspace DOM/React tree; it may only
read registered widget types through `app.services.widgets.get/list/has`. Your job is to take a
request as short as one sentence - "a dice roller for the story", "a panel that tracks which CGs are
done" - to a plugin that builds, installs and works, and, when asked, to publish it.

This file is the order of work. Detail lives in the reference chapters; read a chapter before the
step that needs it.

| Chapter | Read it before | File |
|---|---|---|
| Capability map | step 2, turning the request into API calls | `references/capability-map.md` |
| Manifest | writing `manifest.json` | `references/manifest.md` |
| Studio entry API | writing `src/main.tsx` (framed execution, panels, storage, i18n, actions, agent tools) | `references/studio-api.md` |
| Runtime entry API | writing `src/runtime.ts` (game behaviour, capabilities, events) | `references/runtime-api.md` |
| Blueprint nodes | any node | `references/blueprint-nodes.md` |
| Story commands, text effects | a story line, a text effect, a text-editor contribution | `references/widgets-and-story.md` |
| **Plugin UI design** | **any TSX that renders in the editor** | `references/plugin-ui-design.md` |
| Build, install, publish | step 5 onwards | `references/publish.md` |
| Troubleshooting | anything misbehaves | `references/troubleshooting.md` |
| Reference panel | writing a panel | `assets/examples/NotesPanel.tsx` |

Scripts (Node.js 18+; run them with the path to this skill folder):

| Script | Does |
|---|---|
| `scripts/scaffold.mjs` | Creates the plugin repository from the bundled registry template |
| `scripts/check-plugin.mjs` | Runs auxiliary static checks for manifest shape, declarations, Tailwind classes, design and copy rules |
| `scripts/extract-studio-classes.mjs` | Re-reads the class lists from the user's installed Studio |

`check-plugin.mjs` is an auxiliary check, not Studio's full manifest validator. Studio's installer
remains authoritative and validates the complete schema, including unknown `contributes` keys.

## Ground rules

1. **Never guess an API.** Use only what the reference chapters and the `narraleaf-studio` types
   say exists. If the API cannot do what was asked, say so plainly (capability-map.md, "What a
   plugin cannot do") and offer the nearest thing it can do.
2. **Never import Studio internals** (`@/...`, Electron, Node built-ins, `getInterface()`). Only
   `narraleaf-studio/plugin`, `narraleaf-studio/runtime`, React, and packages you bundle.
3. **Respect the framed studio entry.** A third-party studio entry runs in its own frame and cannot
   access the workspace DOM, React tree, Studio modules or another plugin. It cannot register a new
   interface widget or Studio editor surface: `app.services.widgets.register` throws. Use
   `app.services.widgets.get/list/has` only for read-only inspection of registered widget types.
4. **Prefix and declare.** Every contributed id starts with `<plugin id>.`; every node, text effect,
   test and agent tool is listed in `manifest.json` `contributes`.
5. **The UI follows Studio's design system.** Before writing any editor-side TSX, read
   `references/plugin-ui-design.md` in full. Use the `ui` kit, semantic tokens, `sm` controls in
   panels, only classes that exist in Studio's stylesheet, `data-tip` instead of `title`, the
   freeze guard on every write, and en/zh/ja copy by Studio's rules. This is not optional styling;
   a plugin that looks foreign is unfinished.
6. **Least privilege.** Declare only the runtime capabilities, hosts and permissions the feature
   uses. Each one is shown to the author at install.
7. **Outward steps need the user's yes.** Installing in Studio is the user's action (an approval
   window). Creating repositories, pushing, tagging, releasing and opening registry pull requests
   publish the user's work: confirm each one first.
8. **Say what you are about to do** before each step, and what you did after it.

## Step 1 - Understand the request

From the user's sentence, work out:

- **Who uses it**: the author in the editor, the player in the game, or both.
- **Where it appears**: a side panel, an editor tab, a toolbar action, a node in the blueprint
  palette, a line in the story, a text effect, the game screen, an AI agent's tool list. Interface
  widget authoring is built into Studio and is not a third-party plugin extension point.
- **What it stores**: nothing, project data (versioned with the project), data the game reads, or
  per-player data in the game.
- **What it reaches outside**: files outside the project, the network, a native program.

Fill the gaps with sensible defaults instead of questions. Ask only what you cannot decide and
that is costly to change later - usually just the **publisher handle** for the plugin id (the id is
permanent; the user's GitHub name is a good default). If the user said "just do it", pick
`<their-handle-or-"local">.<kebab-name>` and say so.

## Step 2 - Map it to the API and write the plan

Open `references/capability-map.md`, find every row the request touches, and write a short plan in
the chat:

```
Plugin: acme.dice-roller  "Dice Roller"  (studio + runtime)
Author sees: a "Roll dice" story command (/roll), a Roll Dice blueprint node
Player sees: the result written into a story variable
Contributes: blueprintNodes [acme.dice-roller.roll]; runtimeCapabilities [state.read, state.write]
Permissions shown at install: read and change story variables
Files: src/plugin.ts, src/nodes.ts, src/main.tsx, src/runtime.ts
```

Then go on; the user can correct the plan while you scaffold. Stop and ask only if the plan needs
something the API cannot do or a permission the user may not want (filesystem, network, sidecar).

## Step 3 - Scaffold

```bash
node <skill>/scripts/scaffold.mjs --id acme.dice-roller --name "Dice Roller" --dir ./acme.dice-roller \
  --description "Roll dice from the story and branch on the result." --publisher "Acme" \
  --entries studio,runtime \
  --zh-name "掷骰子" --zh-description "在剧情中掷骰子并按结果分支" \
  --ja-name "ダイスロール" --ja-description "ストーリー中でダイスを振り、結果で分岐する"
cd acme.dice-roller
corepack enable && yarn install
```

The result is a complete repository: `manifest.json`, `package.json` (types from the
`narraleaf-studio` npm package, `esbuild`, `lucide-react`), `build.mjs` (one ESM file per entry,
host modules external), `scripts/package.mjs` (release zip), `.github/workflows/release.yml`,
`src/plugin.ts` (the id, written once) and empty entries. Without Node, copy `assets/template/` by
hand and make the same edits.

## Step 4 - Implement

Write in this order, reading the chapter for each part first:

1. `manifest.json` `contributes` (manifest.md) - declare what you are about to register.
2. Shared definitions both entries use: `src/nodes.ts` (blueprint-nodes.md), and shared render
   helpers for story actions, overlays or inline text effects (widgets-and-story.md).
3. `src/runtime.ts` (runtime-api.md) - game behaviour; register the shared definitions.
4. `src/main.tsx` (studio-api.md) - register the shared definitions, then the editor UI. Read the
   framed execution model in studio-api.md before writing the entry. For any panel, tab or dialog:
   plugin-ui-design.md, and start from `assets/examples/NotesPanel.tsx`.
5. Messages for every word the author reads, in en, zh and ja (plugin-ui-design.md section 9);
   `translations` for node labels. For runtime copy use `app.game.locale.text/words`.

Keep files small and named for what they hold (`DicePanel.tsx`, `store.ts`, `messages.ts`). Store
project data with a `version` field and register a reloader.

## Step 5 - Build and check

```bash
yarn typecheck
yarn build
node <skill>/scripts/check-plugin.mjs .
```

Fix every error and every warning you cannot justify. The class check matters most: a class Studio
never compiled does nothing and reports nothing. If the user runs a Studio other than 2.0.0, refresh
the lists first with `node <skill>/scripts/extract-studio-classes.mjs`. `check-plugin.mjs` is only an
auxiliary check; install validation in Studio remains authoritative.

## Step 6 - Install and try

Hand over to the user (publish.md, "Install it in Studio"): **Launcher → Plugins → Install from
folder → `dist/`**, approve, open a project. Tell them exactly where to look (the rail icon, the
node's palette category, the story command word) and what should happen.

While iterating, rebuild, reinstall `dist/`, and have the user choose **Reload in this workspace**
in the plugin's row menu (Plugins panel); the rebuilt code runs without a version bump. If Studio's MCP tools are connected, verify registration with
`blueprint_nodes`, `story_commands`, read errors with `console_read`, and exercise the game side
with `playtest_start` / `playtest_screenshot`. `ui_widgets` only inspects already registered widget
types; it is not evidence that a third-party plugin added a widget. For panels, ask the user for a
look or a screenshot, then fix what does not match plugin-ui-design.md.

## Step 7 - Publish (only when asked)

Follow publish.md: bump the version in both files, commit `yarn.lock`, push the repository, push a
`v<version>` tag (the workflow releases the zip), then register the zip with the NarraLeaf plugin
registry (`node scripts/register.mjs <zip-url> ...` in a fork of NarraLeaf/Plugins, pull request to
`master`, one reason per permission). Confirm with the user before each of these.

## Finishing

Tell the user, briefly: what the plugin does, where it appears, what it was declared to need, how to
install it, and anything the API could not do. Do not claim it works in Studio until the user has
installed it and it has been seen working.

## Documentation

The NarraLeaf docs are the public reference: https://narraleaf.com/docs/studio/plugin (overview,
first plugin, API reference, manifest, the rock-paper-scissors tutorial). Where they and this skill
disagree on the current Studio, the `narraleaf-studio` types win.
