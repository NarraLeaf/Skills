# Installation and project setup

Read this before adding `narraleaf-react` to a project or changing the player root.

## Requirements

`narraleaf-react` 1.5.1 is a browser-oriented React library. Its peer dependencies are:

| Package | Required version | Notes |
|---|---|---|
| `react` | `>=19` | React 18 is not supported by 1.5.1 |
| `react-dom` | `>=19` | Use the same version as `react` |
| `motion` | `>=11 <12` | Install `motion@11`; Motion 12 is outside the peer range |
| `@emotion/is-prop-valid` | `*` | Peer listed by the package; npm 11 installs it with Motion, but install it explicitly if a strict package manager reports it missing |

Check the exact installed package rather than copying a version from an old tutorial:

```bash
node -p "require('./node_modules/narraleaf-react/package.json').version"
```

## Install in an existing React app

Use the project's package manager. The shortest npm command is:

```bash
npm install narraleaf-react motion@11
```

Then confirm that `react` and `react-dom` resolve to 19 or later and that `motion` resolves to 11.x.
Do not install `narraleaf-react` with a second copy of React; duplicate React instances cause
invalid-hook-call errors and split context.

The package ships its runtime styles through its entry bundle. You do **not** need to import a
separate `narraleaf-react/style.css` file (there is no such export in 1.5.1). Put the host
application's own layout and visual styles in its normal CSS setup.

## Create a player boundary

For a Vite or other client-only React app, create the `Game` once and wrap the player UI in
`GameProviders`:

```tsx
// src/App.tsx
import { useState } from "react";
import { Game, GameProviders, Player } from "narraleaf-react";
import { story } from "./story";

export default function App() {
  const [game] = useState(() => new Game({
    width: 1280,
    height: 720,
    aspectRatio: 16 / 9,
    ratioUpdateInterval: 0,
  }));

  return (
    <GameProviders game={game}>
      <Player
        story={story}
        width="100%"
        height="100%"
        onReady={({ liveGame }) => liveGame.newGame()}
      />
    </GameProviders>
  );
}
```

`useState(() => new Game(...))` creates one instance per mounted app and keeps it stable across
renders. A module-level `const game = new Game(...)` is also valid for a single game page. Do not
call `new Game(...)` directly in render on every pass.

## Next.js App Router

`GameProviders` and `Player` import `client-only`, so the component that renders them must be a
Client Component. Add the directive at the very top of the file:

```tsx
// app/play/page.tsx
"use client";

import { useState } from "react";
import { Game, GameProviders, Player } from "narraleaf-react";
import { story } from "@/lib/story";

export default function PlayPage() {
  const [game] = useState(() => new Game({
    width: 1280,
    height: 720,
    aspectRatio: 16 / 9,
  }));

  return (
    <GameProviders game={game}>
      <Player
        story={story}
        width="100%"
        height="100%"
        onReady={({ liveGame }) => liveGame.newGame()}
      />
    </GameProviders>
  );
}
```

Keep the server `layout.tsx` as a Server Component if the application needs metadata or server
data. Import a Client Component from it rather than adding `"use client"` to the layout. Keep the
player inside a container with an explicit height: a percentage-height player in a zero-height
parent renders nothing visible.

If a host page has browser-only setup that cannot be pre-rendered, wrap the client player in
`next/dynamic` with `ssr: false` from another Client Component. Do not import `narraleaf-react` into
a Server Component.

## Key `GameConfig` fields

`new Game(config)` and `game.configure(config)` accept a deep partial `GameConfig`. The fields most
often used by a host are:

| Field | Default | Purpose |
|---|---|---|
| `width` / `height` | `1920` / `1080` | Stage coordinate system; position and image-size units are based on this |
| `aspectRatio` | `16 / 9` | Stage aspect ratio |
| `minWidth` / `minHeight` | `800` / `450` | Minimum rendered stage size; lower these for narrow mobile hosts (for example `320` / `180`) |
| `ratioUpdateInterval` | `50` | Resize debounce in milliseconds; `0` updates immediately |
| `useWindowListener` | `true` | Listen for keyboard input on the window rather than only the player element |
| `dialog` | built-in dialog | Custom `SayComponent` |
| `menu` | built-in menu | Custom `MenuComponent` |
| `notification` | built-in notification | Custom notification component |
| `nvlDialog` | built-in NVL container | Custom NVL dialog component |
| `preload` | built-in strategy | Custom `PreloadStrategy`; omit it to use `createDefaultPreloadStrategy(game)` |
| `waitForPreload` | `true` | Hold the opening gate until preload finishes |
| `preloadGate` | `"firstFrame"` | Wait for the opening background, or `"scene"` for every registered image |
| `preloadAllImages` | `true` | Preload every discoverable image in the scene |
| `imageCacheBudgetBytes` | `256 * 1024 * 1024` | Fetched image cache budget |
| `decodedImageBudgetBytes` | `128 * 1024 * 1024` | Decoded bitmap cache budget |
| `audioBuses` | `[]` | Additional audio buses below `bgm`, `sound` and `voice` |
| `stage` | `null` | Replace the stage node when the host needs a custom stage |

The full type, including skip, animation, router, cursor and error options, is in
`GameConfig` at <https://www.narraleaf.com/docs/narraleaf-react/core/types/GameConfig> and in
`node_modules/narraleaf-react/dist/game/nlcore/gameTypes.d.ts`.

`game.configure(...)` merges new values at any time, but a few startup fields (notably the
audio-bus tree shape) are read when the player/audio subsystem starts. Set dimensions, custom UI
components and audio buses in the initial `new Game({...})` when possible.

## Vite starter and `nlr-skeleton` warning

The bundled template in `assets/template/` targets Vite 6, React 19, Motion 11 and
`narraleaf-react` 1.5.1. Create a project from it with:

```bash
node <skill>/scripts/scaffold.mjs --dir ./my-novel --name "My Novel"
cd my-novel
npm install
npm run dev
```

The public `nlr-skeleton` package (`nlr-skeleton@0.0.7`) is older than the 1.5.1 API: it pins
`narraleaf-react@^0.9.0` and contains removed configuration such as `defaultTextColor`,
`defaultMenuChoiceColor` and `defaultNametagColor`. Do not use it for new projects. To migrate an
existing skeleton project, update its dependencies and replace the removed configuration using the
current docs and this skill.

## Suggested project layout

Keep the story model separate from React UI so it can be type-checked and tested without mounting
the player:

```text
src/
  App.tsx             Game + GameProviders + Player shell
  story.ts            Story, Scene, Character, Image, Menu, Persistent
  GameDialog.tsx      custom Dialog (optional)
  GameMenu.tsx        custom GameMenu (optional)
  save.ts             SavedGame validation and storage (optional)
  styles.css          host layout and player UI styles
```

The exact filenames can follow the host project's conventions. Keep large story files split by
chapter or scene group when they grow, and keep asset URLs next to the code that imports them.
