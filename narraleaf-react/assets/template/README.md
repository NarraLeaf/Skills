# NarraLeaf React Starter

A small Vite + React 19 + TypeScript starter for a NarraLeaf React story.

## Run

```bash
npm install
npm run dev
```

Open the URL Vite prints (normally `http://localhost:5173`).

## Check and build

```bash
npm run typecheck
npm run build
npm run preview
```

Edit `src/story.ts` for scenes, characters, dialogue and choices. `src/GameDialog.tsx` and
`src/GameMenu.tsx` hold the custom player UI. `src/App.tsx` wires the game, loading screen and
local save/load controls.

The public reference is <https://www.narraleaf.com/docs/narraleaf-react>.
