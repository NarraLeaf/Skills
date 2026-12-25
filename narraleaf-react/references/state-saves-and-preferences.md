# State, saves and preferences

Read this before adding persistent game data, a save/load UI, a settings panel or audio buses.

## Persistent values

Create a namespace through the story so it is registered before play starts:

```ts
const player = story.createPersistent("player", {
  name: "Alex",
  coins: 0,
  hasKey: false,
});
```

If you construct `new Persistent("player", defaults)` yourself, call
`story.registerPersistent(player)` before the story runs.

Use story actions to change values and dynamic words or conditions to read them:

```ts
scene.action([
  player.set("coins", 50),
  player.set("coins", (coins) => coins + 10),
  player.assign({ hasKey: true }),
  narra.say`You have ${player.get("coins")} coins.`,
  Condition.If(player.evaluate("coins", (coins) => coins >= 60), [
    narra.say("The merchant nods."),
  ]),
]);
```

Allowed value leaves are strings, numbers, booleans, `null`, `undefined`, plain objects, arrays
and `Date`. Class instances, functions, DOM nodes, symbols and cyclic references are not
serializable; nesting is capped at 64 levels. `scene.local.set(key, value)` is temporary and is
cleared when the scene exits.

## What `serialize()` returns

`liveGame.serialize()` returns a `SavedGame`:

```ts
type SavedGame = {
  name: string;
  meta: {
    created: number;
    updated: number;
    id: string;
    lastSentence: string | null;
    lastSpeaker: string | null;
    storyHash: string;
    version?: number;
  };
  game: unknown; // engine-owned resumable state and backlog
};
```

Store the entire `SavedGame`, not just a persistent namespace. `meta.storyHash` ties a save to the
story structure; changing scenes, branches or action order can make an old save incompatible.
Text-only edits normally keep the non-strict hash, but do not rely on that for migrations. The
engine-owned game state includes backlog history; when rendering it through `liveGame.getHistory()`,
read the `avatar` field stored on each `type: "say"` entry rather than resolving the speaker's
current avatar again.

## Save and load in React

Every hook in this example must run below `GameProviders`:

```tsx
import type { SavedGame } from "narraleaf-react";
import { useLiveGame } from "narraleaf-react";

const SAVE_KEY = "my-novel:slot-1";

function isSavedGame(value: unknown): value is SavedGame {
  if (!value || typeof value !== "object") return false;
  const save = value as Partial<SavedGame>;
  return typeof save.name === "string"
    && typeof save.meta?.updated === "number"
    && typeof save.meta?.storyHash === "string"
    && typeof save.game === "object";
}

export function SaveButtons() {
  const liveGame = useLiveGame();

  function save() {
    const data = liveGame.serialize();
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  }

  function load() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isSavedGame(parsed)) throw new Error("Invalid save data");
      liveGame.deserialize(parsed, { requireMatchingStory: true });
    } catch (error) {
      console.error("Could not load save", error);
    }
  }

  return (
    <div>
      <button onClick={save}>Save</button>
      <button onClick={load}>Load</button>
    </div>
  );
}
```

`deserialize(savedGame, { requireMatchingStory: true })` checks the story hash before changing
state and throws on a mismatch. Without that option, a mismatch is logged as a warning and loading
continues. Use `false`/omitted only when the host deliberately supports cross-version saves and
shows its own migration warning. The engine also rejects unsafe restored image or CSS URLs, but
that is not a substitute for validating the surrounding storage shape.

Storage choices:

- `localStorage` is simple, synchronous and device-local; good for small browser demos.
- IndexedDB or a server/database is better for large saves, multiple profiles or cross-device sync.
- Treat uploaded or network-provided saves as untrusted: validate shape, size and version, catch
  `JSON.parse`/`deserialize` errors and never execute save content.

Keep save-slot metadata (`data.meta.updated`, `lastSpeaker`, `lastSentence`) for a save list.

## Preferences are separate from saves

Player preferences live on `game.preference`, not in a `SavedGame`. Read and update them with
`usePreference` or the `Preference` class:

```tsx
import { usePreference } from "narraleaf-react";

export function TextSettings() {
  const [cps, setCps] = usePreference("cps");
  const [autoForward, setAutoForward] = usePreference("autoForward");

  return (
    <label>
      Text speed ({cps} cps)
      <input
        type="range"
        min={1}
        max={60}
        value={cps}
        onChange={(event) => setCps(Number(event.target.value))}
      />
      <button onClick={() => setAutoForward(!autoForward)}>
        Auto-forward: {autoForward ? "on" : "off"}
      </button>
    </label>
  );
}
```

`usePreference`'s setter accepts the next value directly (no `setState(previous => ...)` form).
Common keys include `cps`, `autoForward`, `skip`, `showDialog`, `gameSpeed`, `voiceVolume`,
`bgmVolume`, `soundVolume`, `globalVolume`, `voiceEndMode`, `skipDelay` and `skipInterval`. The
full type and defaults are in `GamePreference`.

Persist preferences explicitly in the host:

```tsx
import { useEffect } from "react";
import { useGame } from "narraleaf-react";

function PreferenceStorage() {
  const game = useGame();

  useEffect(() => {
    const raw = localStorage.getItem("my-novel:preferences");
    if (raw) {
      try {
        game.preference.importPreferences(JSON.parse(raw));
      } catch {
        // Ignore corrupt preferences and keep the defaults.
      }
    }

    const token = game.preference.onPreferenceChange(() => {
      localStorage.setItem(
        "my-novel:preferences",
        JSON.stringify(game.preference.exportPreferences()),
      );
    });
    return () => token.cancel();
  }, [game]);

  return null;
}
```

`importPreferences` overrides current values and triggers change events. Do not put preference
data inside `SavedGame` or reset preferences when loading a story save.

## Audio buses

`bgm`, `sound` and `voice` are seeded buses. Declare extra buses in `GameConfig.audioBuses`:

```ts
const game = new Game({
  audioBuses: [
    { id: "ambience", parentId: "bgm", volume: 0.7 },
    { id: "alice", parentId: "voice", volume: 0.9 },
  ],
});
```

Route clips with `Sound.bgm({ src, type: "ambience" })` or
`Sound.voice({ src, type: "alice" })`. The bus tree shape is read when audio starts; changing it
with `game.configure` after mount does not re-parent live buses. Player-controlled volumes are
stored separately from the declared mix:

```ts
const savedVolumes = localStorage.getItem("my-novel:mixer");
if (savedVolumes) game.audioBuses.setVolumes(JSON.parse(savedVolumes));

// When the mixer changes:
localStorage.setItem(
  "my-novel:mixer",
  JSON.stringify(game.audioBuses.getVolumes()),
);
```

`game.audioBuses.setVolume(id, value)` changes a bus live and is safe to call before audio mounts.
The `bgmVolume`, `soundVolume` and `voiceVolume` preferences are the player half of the seeded
buses, so `usePreference("voiceVolume")` and `game.audioBuses.getVolume("voice")` stay in sync.
