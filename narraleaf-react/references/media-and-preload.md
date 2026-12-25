# Media and preloading

Read this before adding images, backgrounds, audio, voice, video or custom preload settings.

## Images and backgrounds

```ts
import { Dissolve, FadeIn, Image, Scene } from "narraleaf-react";

const portrait = new Image({
  src: "/art/narra.webp",
  position: { xalign: 0.5, yalign: 0.42 },
  zoom: 0.72,
});

const room = new Scene("room", {
  background: "/art/room.webp",
});
```

Use either an imported bundler URL (`import roomUrl from "./room.webp"`) or an absolute public URL
(`/art/room.webp`) consistently. In Vite, files in `public/` are served from `/`; in Next.js, put
static files in `public/`. When deploying under a subpath, set the framework's base path and use
the corresponding URL instead of hardcoding a domain root.

`Scene.setBackground(...)` or `scene.background.char(...)` changes a background:

```ts
room.action([
  room.setBackground("/art/room-night.webp", new Dissolve({ duration: 500 })),
  portrait.show({ duration: 400, ease: "easeOut" }),
  portrait.hide({ duration: 400 }),
]);
```

`Image` starts hidden until `show()`. Its chainable methods include `show`, `hide`, `char`,
`transform`, `opacity`, `zoom`, `scale`, `rotate`, `position`, `darken`, `mask` and visual-effect
helpers. `FadeIn` takes `{ duration, offset?, easing? }`, where `offset` is a `[x, y]` pixel
tuple; `Dissolve` takes `{ duration, easing? }`.

### Parallax layers

`Layer` and `Scene` support camera-relative parallax in 1.5.1:

```ts
import { Layer, Scene } from "narraleaf-react";

const sky = new Layer("sky", { zIndex: -3, parallax: 0 });
const hills = new Layer("hills", { zIndex: -2, parallax: 0.3 });
const branches = new Layer("branches", { zIndex: 5, parallax: 1.4 });

const street = new Scene("street", {
  background: "/art/street.webp",
  backgroundLayerParallax: 0.6,
});
```

`parallax` defaults to `1`. A value of `0` stays fixed, values below `1` read as farther away, and
values above `1` read as nearer. Pan and zoom are shared according to the factor, while rotation
applies to every layer. A layer's own transform still applies in its local coordinate system.
`Scene.backgroundLayerParallax` controls the scene's own background layer.

### Tag groups and layered images

A static `Image` uses a string `src`. For pre-composited appearances, use a tag-based `src` with
`groups`, `defaults` and `resolve`; switch appearances with `image.char([...tags], transition)`:

```ts
const narra = new Image({
  src: {
    groups: [
      ["happy", "sad", "angry"],
      ["casual", "formal"],
    ],
    defaults: ["happy", "casual"],
    resolve: (emotion, outfit) => `/art/narra-${emotion}-${outfit}.webp`,
  },
});

scene.action([
  narra.show(),
  narra.char(["sad", "formal"], new Dissolve({ duration: 400 })),
]);
```

For separate body/expression files, use a layered `src`:

```ts
const narra = new Image({
  src: {
    layers: [
      "/art/narra/body.webp",
      { casual: "/art/narra/casual.webp", formal: "/art/narra/formal.webp" },
      { happy: "/art/narra/happy.webp", sad: "/art/narra/sad.webp" },
    ],
    defaults: ["casual", "happy"],
  },
});
```

Do not mix a string `src` with tag or layer configuration on the same `Image`. Constant and
enumerable variant sources are automatically registered for preload. A function layer is opaque to
the preloader; register every URL it can return with `scene.preloadImage(url)`. The same applies to
any image source the built-in preloader cannot discover.

## Audio and voice

`Sound` has three typed constructors:

```ts
import { Sound } from "narraleaf-react";

const theme = Sound.bgm({
  src: "/audio/theme.ogg",
  loop: true,
  volume: 0.5,
});

const door = Sound.sound({
  src: "/audio/door.ogg",
  volume: 0.8,
});

const greeting = Sound.voice({
  src: "/voice/narra/greeting.ogg",
  volume: 0.9,
});
```

Use audio actions inside a scene:

```ts
scene.action([
  door.play(),                              // continues with the story
  door.play(0, { waitForEnd: true }),        // holds the story until it ends
  door.setVolume(0.3, 300),
  door.pause(200),
  door.resume(200),
  door.stop(300),
]);
```

The old `Sound.sync` option no longer exists; `play()` no longer blocks by default. Use
`{ waitForEnd: true }` only when the story must wait for a non-looping clip. Set background music
on the scene config or with `scene.setBackgroundMusic(sound, fadeMs)`; pass `null` to stop it:

```ts
const room = new Scene("room", {
  background: "/art/room.webp",
  backgroundMusic: theme,
  backgroundMusicFade: 800,
});

room.action([
  room.setBackgroundMusic(Sound.bgm("/audio/night.ogg"), 800),
]);
```

Attach voice per line or through a scene-level voice map/resolver:

```ts
const room = new Scene("room", {
  voices: {
    "narra-001": "/voice/narra/001.ogg",
    "narra-002": Sound.voice("/voice/narra/002.ogg"),
  },
});

room.action([
  narra.say("Good morning.", { voiceId: "narra-001" }),
  narra.say("Take care.", { voice: greeting }),
]);
```

For immediate UI feedback outside the story graph, use `liveGame.playSound(url)` from a component
below `GameProviders`; use a story action for audio that should take part in save/history.

### Audio buses

`bgm`, `sound` and `voice` always exist. Declare additional buses under `GameConfig.audioBuses`
and route clips with `Sound.bgm({..., type})`, `Sound.voice({..., type})` or
`Sound.sound({..., type})`. The declared `volume` is the author's mix; `game.audioBuses.setVolume`
is the player's separate slider value. See `references/state-saves-and-preferences.md` for
persisting the player half with `getVolumes()` / `setVolumes()`.

## Video

`Video` is a full-player-size element:

```ts
import { Video } from "narraleaf-react";

const cutscene = new Video({
  src: "/video/opening.mp4",
  muted: true,
});

scene.action([
  cutscene.preload(),
  cutscene.show({ duration: 400 }),
  cutscene.play(), // waits for the clip to finish
  cutscene.hide({ duration: 400 }),
]);
```

`preload()` puts the element on the stage without displaying it so buffering starts early.
`pause`, `resume`, `stop` and `seek(seconds)` are available; `play()` waits for the clip to finish,
while `resume()` does not. Video playback is supported in 1.5.1.

## Preload and lifecycle

The player resolves and warms images ahead of display. The main configuration fields on `Game` are:

| Field | Default | Meaning |
|---|---|---|
| `preload` | built-in strategy | Custom `PreloadStrategy`; omit it to use `createDefaultPreloadStrategy(game)` |
| `waitForPreload` | `true` | Hold the opening gate until the preload pass completes |
| `preloadGate` | `"firstFrame"` | Wait for the opening frame (`"firstFrame"`) or the scene's full registered set (`"scene"`) |
| `preloadAllImages` | `true` | Register every image the scene can discover; `false` predicts upcoming actions |
| `preloadConcurrency` | `5` | Parallel image fetches |
| `preloadDelay` | `100` | Delay between speculative batches in milliseconds |
| `maxPreloadActions` | `10` | Look-ahead actions when not preloading all images |
| `forceClearCache` | `false` | Clear the image cache on scene changes |
| `imageCacheBudgetBytes` | `256 MiB` | Fetched image bytes retained by the cache |
| `decodedImageBudgetBytes` | `128 MiB` | Decoded bitmap bytes retained by the cache |

The three important signals are:

- `Player.onReady`: the player is initialized; call `liveGame.newGame()` here.
- `onPreloadComplete`: the initial preload pass finished; this can happen before the first scene
  is mounted.
- `onFirstSceneReady`: the first scene is mounted and has had a browser frame; use this to remove
  a host loading overlay.

If a scene contains many alternative images, `preloadGate: "scene"` avoids late reveals at the cost
of slower entry; `"firstFrame"` starts faster and keeps warming the rest. `scene.preloadImage(...)`
manually registers URLs the automatic strategy cannot see.

### Custom preload strategy

Set `GameConfig.preload` to a `PreloadStrategy` to replace what is planned and when it is warmed.
The player keeps ownership of the image cache, budgets, mounted-element pins and the URL finally
shown. When `preload` is omitted, the player uses the built-in strategy, available as
`createDefaultPreloadStrategy(game)`.

The root package exports `PreloadStrategy`, `PreloadPlan`, `PreloadEntry`, `PreloadMoment`,
`PreloadResource`, `PreloadResourceType`, `PreloadBand`, `PreloadAcquisition` and
`createDefaultPreloadStrategy`.

```ts
import type { PreloadPlan, PreloadStrategy } from "narraleaf-react";

const preload: PreloadStrategy = {
  plan(moment): PreloadPlan | null {
    if (moment.kind !== "scene") return null;
    return {
      entries: [
        { type: "image", src: "/art/room.webp", band: "gate", decode: true },
      ],
      audio: [],
      keep: ["/art/room.webp"],
    };
  },
  async acquire(resource, signal) {
    return { url: resource.src, bytes: 0 };
  },
  onMissing(resource) {
    console.warn("Unplanned asset", resource);
  },
};
```

- `plan(moment)` may be synchronous or asynchronous. `PreloadMoment` is either a `scene` moment or
  an `advance` moment.
- `PreloadPlan` has `entries`, optional `audio`, `video`, `keep` and `pin` collections. `PreloadEntry`
  currently supports images and carries `band: "gate" | "soon" | "idle"` plus optional `decode`.
- `acquire(resource, signal)` can replace the default fetch and object-URL flow. Return
  `{ url, bytes?, release? }` or `null` to show the resource URL directly.
- `onMissing(resource)` reports a resource the current plan did not cover. It is called at most once
  per URL.
- `preloadDelay`, `preloadConcurrency`, `preloadGate`, `preloadAllImages`,
  `imageCacheBudgetBytes` and `decodedImageBudgetBytes` still configure the built-in strategy and
  cache budgets.

### Cache statistics and audio retention

Inspect the image and audio caches through the live game state:

```ts
const imageStats = liveGame.getGameState()?.getImageCache()?.getStats();
const audioStats = liveGame.getGameState()?.audioManager.getCacheStats();

liveGame.getGameState()?.audioManager.retainOnly([theme, door]);
```

- Image cache statistics include `entries`, `blobBytes`, `decodedEntries`, `decodedBytes`, `pinned`
  and `budget`.
- Audio cache statistics include `entries`, `loading` and `decodedBytes`.
- `retainOnly(sounds)` keeps the given audio clips and releases other cache references. A clip that
  is still playing remains held by its playback token until the clip ends, and clips shared with
  the previous scene are not released unnecessarily.
- `AudioManager` is not a root export; access it through `liveGame.getGameState()?.audioManager`.

## Asset safety and save restoration

When loading a save, restored image and CSS `url(...)` values are checked by the engine:
`javascript:`, `vbscript:`, `file:`, `filesystem:` and non-image `data:` URLs are refused. This
protects the stage from malicious saved values; it does not replace validating the save shape and
size before calling `deserialize`. Use normal image media types and relative/absolute HTTP(S) URLs
for assets.
