# Player and custom UI

Read this before wiring the player root, lifecycle callbacks, hooks or custom player components.

## Provider and player contract

`GameProviders` supplies the `Game`, router, stage-scaling, preload and notification contexts.
`Player` must be rendered inside it. Hooks such as `useGame`, `useLiveGame`, `usePreference`,
`useDialog` and `useKeyBinding` must be called below `GameProviders`.

Create one `Game` per player page and pass it to `GameProviders`:

```tsx
"use client";

import { useState } from "react";
import { Game, GameProviders, Player } from "narraleaf-react";
import { GameDialog } from "./GameDialog";
import { GameMenu } from "./GameMenu";
import { story } from "./story";

export default function GamePage() {
  const [game] = useState(() => new Game({
    width: 1280,
    height: 720,
    aspectRatio: 16 / 9,
    dialog: GameDialog,
    menu: GameMenu,
  }));

  return (
    <GameProviders game={game}>
      <Player
        story={story}
        width="100%"
        height="100%"
        onReady={({ liveGame }) => liveGame.newGame()}
        onFirstSceneReady={() => setLoading(false)}
        onError={(error) => setError(error.message)}
      />
    </GameProviders>
  );
}
```

`GameProviders` can create an internal game when `game` is omitted, but passing a stable instance
is clearer and lets the host configure it before mount.

## Player props and lifecycle

| Prop / callback | When it happens | What to do there |
|---|---|---|
| `story` | Passed when the player mounts | Export the `Story` instance from the story module |
| `width` / `height` | Layout props | Use numbers or CSS strings; the parent must have height |
| `className` | Applied to the player container | Use it for host layout, not to hide the stage |
| `onReady` | Player is initialized; not a preload or render guarantee | Call `liveGame.newGame()` |
| `onPreloadComplete` | Initial preload pass finished; may be before the game is entered | Advance a loading bar if needed |
| `onFirstSceneReady` | Preload finished, first scene mounted and the browser had a frame | Hide the outer loading overlay |
| `onEnd` | Story ended | Show an ending/retry UI if the host has one |
| `onError` | Player encountered an error (called once per lifecycle) | Show a readable fallback and log the error |
| `active` | Defaults to true | Hide/show the player while keeping pages mounted |
| `children` | Rendered alongside the player | Add host overlays, quick menu or save UI |

Important: `onReady` is where `newGame()` belongs. `onPreloadComplete` is **not** a
"first scene is visible" signal in current versions; use `onFirstSceneReady` for a loading cover.
Calling `newGame()` twice resets the story and is a common cause of a blank or restarting player.

The same lifecycle points are available on `Game`: `onPreloadComplete`,
`oncePreloadComplete`, `whenPreloadComplete()`, `isPreloadComplete()`,
`onFirstSceneReady`, `onceFirstSceneReady`, `whenFirstSceneReady()` and `isFirstSceneReady()`.

## Hooks

```tsx
import {
  useDialog,
  useGame,
  useKeyBinding,
  useLiveGame,
  usePreference,
  useRouter,
} from "narraleaf-react";
```

- `useGame()` returns the configured `Game`.
- `useLiveGame()` returns the `LiveGame` runtime (`serialize`, `deserialize`, events, history,
  notifications, current game state, `captureImage`).
- `usePreference(key)` returns `[value, setValue]`; the setter takes a direct value and does not
  accept a functional updater.
- `useDialog()` reads the active dialog line (`done`, `text`, `isNarrator`, `metadata`) inside a
  component rendered by `Dialog`.
- `useKeyBinding(...)` integrates the game's key map with host UI.
- `useRouter()`, `usePathname()`, `useParams()` and `useQueryParams()` drive the player page router.

Never call these hooks outside `GameProviders`; doing so is an invalid-context error. If a toolbar
must sit outside `Player` but read the runtime, render it as a sibling inside `GameProviders`.

## Backlog, history and screenshots

`liveGame.getHistory()` returns the backlog entries up to the current line, and
`liveGame.getFuture()` returns lines that were read and stepped back past. A `type: "say"` entry
contains `text`, `voice`, `voiceId`, `character` and `avatar`. `avatar` is the URL shown for that
line, or `null` when no avatar was displayed; it may be absent on entries created by an older
version or save. A backlog UI must use that stored `avatar` directly and must not resolve the
character's current avatar again. `voiceId` is the identifier for a replay button, while `voice` is
the resolved audio URL. Use `liveGame.restoreToHistory(token)`, `liveGame.undo()` and
`liveGame.redo()` to move through recorded history.

For a save-slot thumbnail or other screenshot, call `liveGame.captureImage(...)` from a component
below `GameProviders`:

```ts
const thumbnail = await liveGame.captureImage({
  maxEdge: 960,
  type: "image/webp",
  quality: 0.85,
  backgroundColor: "#000",
});
```

`captureImage` returns an image data URL and captures only the Player element. `maxEdge` is the
longest-edge pixel limit and never exceeds the size allowed by the device pixel ratio. `type`
supports `image/png`, `image/jpeg` and `image/webp`; a browser that cannot encode the requested type
falls back to PNG. `quality` applies to JPEG and WebP, and `backgroundColor` is used for formats
without transparency. Calling it before the Player element is mounted throws.

## Custom dialog

Pass a component to `new Game({ dialog: GameDialog })` or `game.configure({ dialog: GameDialog })`.
Inside it compose `Dialog`, `Nametag`, `Texts` and optional `Avatar`:

```tsx
import { Avatar, Dialog, Nametag, Texts, useDialog } from "narraleaf-react";

export function GameDialog() {
  const { done, isNarrator } = useDialog();

  return (
    <Dialog className="game-dialog">
      {!isNarrator && <Nametag className="game-nametag" />}
      <div className="game-dialog-row">
        <Avatar className="game-avatar" />
        <Texts className="game-text" defaultColor="#f8fafc" fontSize={22} />
      </div>
      <span className={done ? "next-mark ready" : "next-mark"} aria-hidden="true">▼</span>
    </Dialog>
  );
}
```

`Dialog` accepts Motion props (`initial`, `animate`, `exit`, `transition`, `layout`) and standard div
props. `Texts` defaults (`defaultColor`, `fontSize`, `fontWeight`, `fontFamily`, `autoFit`,
`autoFitMinFontSize`, vertical-text props) can be overridden per sentence/word. `Avatar` renders
nothing when the current line has no avatar. Use `TextsPreview` for settings previews outside the
running dialog.

Do **not** configure `defaultTextColor`, `defaultNametagColor` or dialog fonts on `GameConfig`;
those fields were removed. Set defaults on the components or the host CSS. `Dialog` is inside the
player stage, so use the stage coordinate system (for example `1280x720`) rather than assuming
viewport pixels.

## Custom menu

`Menu` in the story API is the branching script element; `GameMenu` and `Item` are the React UI
components. Configure the custom component with `new Game({ menu: GameMenu })`:

```tsx
import { GameMenu, Item } from "narraleaf-react";

export function GameMenu({ items }: { items: number[] }) {
  return (
    <GameMenu className="game-menu">
      <div className="game-menu-panel">
        {items.map((index) => (
          <Item
            key={index}
            className="game-menu-item"
            defaultColor="#f8fafc"
            fontSize={20}
          />
        ))}
      </div>
    </GameMenu>
  );
}
```

The root `GameMenu` sits above the stage. Make the root `pointer-events: none` and the actual menu
panel `pointer-events: auto` when the rest of the stage must still accept clicks. `Item` supports
`bindKey` for keyboard selection and text defaults (`defaultColor`, font-size/weight/family);
sentence and word styling still wins.

## Notifications and NVL

A notification component receives `{ notifications }` and should render `Notifications` wrapping
one element per `{ id, message }`:

```tsx
import { Notifications, type INotificationsProps } from "narraleaf-react";

export function GameNotifications({ notifications }: INotificationsProps) {
  return (
    <Notifications className="game-notifications">
      {notifications.map(({ id, message }) => (
        <div key={id} className="game-notification">{message}</div>
      ))}
    </Notifications>
  );
}
```

Configure it with `new Game({ notification: GameNotifications })`. Trigger one with
`liveGame.notify("Saved")`, which returns a cancellable token.

For NVL mode, use `scene.nvl([...])` or the callback form with `nvl.show()`, `nvl.hide()` and
`nvl.end()`. Replace the container through `new Game({ nvlDialog: CustomNvlContainer })`; keep
`NvlContainer` as the outer wrapper and render `Nametag`/`Texts` per entry, or use
`DefaultNvlContainer` and supply `renderDialogItem` for row styling.

## Layout and accessibility

- Give the page/container a real height (`100dvh`, a fixed aspect box, or a sized layout) and use
  `width="100%" height="100%"` on the player.
- The player scales a fixed-aspect stage inside its container. `GameConfig.minWidth` / `minHeight`
  clamp that stage (defaults `800x450`), so a narrow phone container can clip or crop the stage if
  the floors are too high. Set them low enough for the smallest host size (for example
  `minWidth: 320, minHeight: 180`) and size base text/components so they stay legible after scaling.
- Keep interactive choices keyboard reachable; use real buttons/links in custom UI and do not
  trap focus.
- Do not put `pointer-events: none` on the whole player; apply it only to non-interactive
  decorative overlays.
- Respect `prefers-reduced-motion` in host CSS; Motion-based transitions should be optional for
  users who request reduced motion.
- Keep contrast and text size legible at the configured stage dimensions; check narrow viewports.
- Avoid duplicating page scroll and stage click handlers; let the player own stage navigation and
  keep host chrome outside the stage.
