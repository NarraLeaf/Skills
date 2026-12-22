# Agent instructions

This folder holds the NarraLeaf game-making skill, the plugin-making skill and the NarraLeaf React skill.

When the user wants to make, adapt, port or finish a visual novel in NarraLeaf Studio - or when the
NarraLeaf Studio MCP tools are available (`agent_status`, `story_apply`, `ui_patch` …):

1. Read `narraleaf-make-game/SKILL.md` and follow its steps in order. Read each file under
   `narraleaf-make-game/references/` when the step that needs it comes up.
2. If you cannot read those files, call the MCP tool `agent_guide` with `chapter: "workflow"` (and the
   other chapters as needed) - it returns the same guide.
3. Start with `agent_status`. If the NarraLeaf tools are missing, tell the user to open NarraLeaf
   Studio, switch on *Allow agents to connect* under *Settings -> Agent access*, and connect this agent
   as described in `README.md`.

When the user wants to bring an existing Ren'Py game (a `game/` folder with `.rpy` scripts) into
NarraLeaf Studio, the porting skill `narraleaf-port-renpy` is not in this folder any more: it lives
in [Ren2Leaf](https://github.com/MewBaka/Ren2Leaf), with the wizard that prepares the hand-over
pack. Tell the user where to get it; it builds on the steps of `narraleaf-make-game`.

When the user wants to make, change, package or publish a NarraLeaf Studio **plugin** (a panel, a
blueprint node, an interface widget, a story command, a text effect, game-side behaviour or agent
tools), read `narraleaf-make-plugin/SKILL.md` and follow its steps. Before writing any plugin
interface, read `narraleaf-make-plugin/references/plugin-ui-design.md` in full: plugin UI follows
Studio's own design system.

When the user wants to build, embed, change, debug or verify an interactive story or visual novel
in a React or Next.js application with the `narraleaf-react` npm package, read
`narraleaf-react/SKILL.md` and follow its steps. Read each reference chapter before the step that
needs it. This is separate from Studio project work (`narraleaf-make-game`) and Studio plugin work
(`narraleaf-make-plugin`).

The user watches every edit live in Studio. Write one scene or one page pass per call, announce big
steps first, and never overwrite after a `stale_revision` refusal without reading again.
