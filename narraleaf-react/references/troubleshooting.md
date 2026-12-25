# Troubleshooting

Match the symptom first, then change the smallest thing that explains it.

## Installation and build

| Symptom | Likely cause | Fix |
|---|---|---|
| Peer warning for React or React DOM | Project is on React 18 or mismatched copies | Upgrade `react` and `react-dom` to 19+, ensure one resolved copy; reinstall the lockfile |
| Peer warning for Motion | Project installed Motion 12+ | Install `motion@11` (`npm install motion@11`); 1.5.1 declares `>=11 <12` |
| `Module not found: client-only` or a server-only error | `GameProviders`/`Player` imported in a Server Component | Add `"use client"` to the component that renders them; keep layout/page server shell separate |
| `Invalid hook call` / duplicate React context | Two React copies in the bundle, or a hook outside `GameProviders` | Deduplicate React/Motion in the package manager; call hooks below `GameProviders` |
| `narraleaf-react` type errors after copying an old tutorial | The tutorial targets 0.9/older API | Check installed 1.5.1 declarations and update removed options; do not use `any` |
| Type error on `defaultTextColor`, `defaultMenuChoiceColor`, `defaultNametagColor` | Those fields were removed from `GameConfig` | Set defaults on `Texts`, `Nametag`, `GameMenu`/`Item`, or host CSS; pass custom components via `dialog`/`menu` |
| Type error on `Sound.sync` or `play()` not blocking | `sync` was removed | Use `sound.play(0, { waitForEnd: true })` when the story must wait; otherwise `sound.play()` |
| Type error on `FadeIn(1000, ...)` | 1.5.1 `FadeIn` takes an options object | Use `new FadeIn({ duration: 1000, offset: [0, 0] })`; `Dissolve` takes `{ duration }` |

## Blank or frozen player

1. **Is `newGame()` called?** The story does not start just because `<Player story={story} />`
   renders. Start it from `onReady`:

   ```tsx
   <Player story={story} onReady={({ liveGame }) => liveGame.newGame()} />
   ```

2. **Does the player have height?** `width="100%" height="100%"` collapses inside a parent with
   `height: 0`. Give the page or container an explicit height such as `100dvh`.
3. **Did you create `Game` inside render?** Calling `new Game(...)` on every render resets the
   runtime. Use `const [game] = useState(() => new Game({...}))` or module scope.
4. **Did the loader hide too late or too early?** `onPreloadComplete` can fire before the first
   scene is mounted. Hide the loading cover in `onFirstSceneReady`.
5. **Did `onError` surface an error?** Add a visible fallback; otherwise an exception looks like a
   blank canvas. Read the browser console and network tab for the original error.
6. **Is the story entry attached?** Confirm `story.entry(firstScene)` and that the first scene
   has at least one action (`scene.action([...])`).
7. **Is an action after `jumpTo` expected to run?** A plain `jumpTo` disposes the caller. Move
   actions before the jump or use `{ returnable: true }`.

## Story and state issues

| Symptom | Explanation | Fix |
|---|---|---|
| A choice's `.hideIf()` affects the wrong item | Chain modifiers immediately after the choice they guard | Put `hideIf`/`disableIf` after the corresponding `.choose(...)` |
| `ElseIf`/`Else` throws or never runs | Branches are order-sensitive and `Else` must be last | Use `Condition.If(...).ElseIf(...).Else(...)` in order |
| Persistent data disappears when leaving a scene | Used `scene.local` | Use `story.createPersistent(name, defaults)` for values that must survive scenes/saves |
| `player.set(...)` used as a value | `set`/`assign` build actions, not immediate getters | Put them in `scene.action([...])`; use `player.get(key)` for dynamic words and `player.evaluate(...)` for conditions |
| Save contains classes/functions or fails to serialize | Only JSON-like leaves and `Date` are storable | Store plain objects/arrays/numbers/strings/booleans/null/undefined/Date; avoid class instances and cycles |
| Old save rejected with a story hash error | Scene/action structure changed, or a different story is loaded | Use `requireMatchingStory: true` deliberately; migrate/clear old saves in the host |
| Corrupt localStorage throws | No validation around `JSON.parse`/`deserialize` | Wrap in `try/catch`, validate the `SavedGame` shape and show a non-fatal message |

## Hooks and custom UI

| Symptom | Likely cause | Fix |
|---|---|---|
| `useDialog` returns undefined or throws | Called outside a component rendered inside `Dialog` | Move the hook into the custom `Dialog` component (or its child), not the page shell |
| `useGame` / `useLiveGame` / `usePreference` throws | Called outside `GameProviders` | Render the component as a descendant of `GameProviders` |
| `usePreference` setter ignores a function | The hook setter accepts a direct value, not React's functional updater | Compute the next value from the current value and pass that value |
| Choice item clicks fall through / stage unclickable | Root overlay uses `pointer-events: auto` everywhere or decorative overlay blocks the stage | Set root menu `pointer-events: none`, panel `pointer-events: auto`; keep stage navigation free |
| Player UI looks tiny or overflows | Custom CSS uses viewport pixels instead of stage units | Design against `GameConfig.width x height` (e.g. `1280x720`), let the player scale the stage |
| Custom dialog/menu does not appear | Component not passed to `GameConfig` or wrong component type | Pass `dialog`, `menu`, `notification`, `nvlDialog` in `new Game({...})` or `game.configure({...})` |

## Assets, audio and preload

| Symptom | Likely cause | Fix |
|---|---|---|
| Background/image 404 | Wrong public path, base path or imported URL | Put static files under `public/` or import them; use the bundler's base URL when deployed under a subpath |
| Image appears late on first show | Function layer or opaque URL not registered | Use enumerable layer variants or `scene.preloadImage(url)` |
| Audio never starts on first click | Browser autoplay policy blocks sound before user interaction | Start audio from a user gesture (for example the first stage click or Start button) |
| `play()` immediately advances to next line | Audio no longer blocks by default in 1.5.1 | Pass `{ waitForEnd: true }` to `play(0, { waitForEnd: true })` |
| A custom `Sound` bus is silent or warns | Bus id not declared in `GameConfig.audioBuses` | Add the bus declaration; remember the tree is read when audio starts |
| Restored image/CSS URL is rejected | Save contains an unsafe URL such as `javascript:` or a non-image `data:` URL | Store validated image HTTP(S)/safe paths; reject untrusted saves before `deserialize` |
| `nlr-skeleton` project fails to type-check | Skeleton 0.0.7 pins `narraleaf-react@0.9` and old config | Upgrade to `narraleaf-react@1.5.1`, then migrate config/API using the current docs; prefer `assets/template/` |
| `captureImage` throws "Player Element Not Mounted" | Called before the Player element is mounted | Call it after `onReady` or after the player component mounts, and verify `liveGame.getGameState()` |
| A registered word renderer shows plain text | The id was not registered before the line played | Call `registerWordRenderer(id, Component)` before play, check `getWordRenderer(id)`, and clean up when the host unmounts |
| Image or audio memory grows unexpectedly | The default preload plan retains assets, or audio cache references are still held | Tune the cache budgets, use a custom `preload` plan with `keep`/`pin`, and call `audioManager.retainOnly([...])` for the current scene |

## First diagnosis commands

```bash
node -p "require('./node_modules/narraleaf-react/package.json').version"
node -p "require('./node_modules/react/package.json').version"
node -p "require('./node_modules/motion/package.json').version"
node <skill>/scripts/check-project.mjs .
npm run typecheck
npm run build
```

Inspect the browser console and network requests before changing code. If the installed
`narraleaf-react` type differs from an example here, the installed type is the source of truth.
