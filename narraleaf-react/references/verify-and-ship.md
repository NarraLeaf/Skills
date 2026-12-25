# Verify and ship

Read this before declaring a NarraLeaf React change complete or deploying it.

## 1. Static checks

Use the project's own scripts first. For a Vite/TypeScript starter created from this skill:

```bash
npm run typecheck
npm run build
node <skill>/scripts/check-project.mjs .
```

For a Next.js project, run the existing `tsc --noEmit` (or `npm run typecheck`), `npm run lint` if
configured, and `npm run build`. Do not replace a failing type-check with `any` or skip it because
the dev server appears to work.

`scripts/check-project.mjs` is a lightweight, dependency-free check for:

- `narraleaf-react` is declared and React/React DOM are 19+ while Motion is 11.x;
- a Next.js client boundary for the player and player hooks;
- removed or stale configuration names such as `defaultTextColor`, `defaultMenuChoiceColor`,
  `defaultNametagColor` and `Sound.sync`;
- the presence of `GameProviders` and `Player` wiring, and a warning when `newGame()` is not
  visible in a player file.

It is a helper, not a replacement for TypeScript or a browser test. Fix every error; justify any
warning you keep.

## 2. Production build

Vite writes the production bundle to `dist/` by default:

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Next.js uses its normal build and start commands:

```bash
npm run build
npm run start
```

Confirm the build contains no warnings about missing `narraleaf-react`, `motion`, React 19 peer
dependencies or duplicate React copies. Check that asset URLs emitted by the bundler point at files
that actually exist under the deployment base path.

## 3. Browser smoke test

A type-checked story can still be blank if the client boundary, provider or lifecycle is wrong.
Load the served app in a real browser and verify:

1. **Initial paint**: no console error, no unhandled rejection, no 404 for images/audio, and no
   blank stage. A loading overlay should disappear by `onFirstSceneReady`.
2. **Dialogue**: advance at least two lines. The nametag, text and avatar/dialog layout should be
   visible at desktop and narrow widths.
3. **Branching**: choose an option, follow the branch, and verify a persistent value changes a later
   line or condition. Do not test only the default branch if the story has choices.
4. **Controls**: click through the stage; verify keyboard focus and choice buttons are reachable.
5. **Save/load (if present)**: save, advance, load and confirm the scene/dialogue restores. Test a
   corrupt JSON value and a save from another story; they should fail without a blank page.
6. **Responsive layout**: check a desktop viewport and a narrow mobile viewport (for example
   `390x844`). No page-level horizontal scrollbar; the menu and dialog remain usable.
7. **End/error paths**: if the story ends or has an error boundary, confirm `onEnd`/`onError`
   surfaces a deliberate UI rather than an empty screen.

When the host uses 1.5.1 features, include them in the browser smoke test: `captureImage`
thumbnails, a registered word renderer, parallax camera movement, and custom preload or cache
behavior. When reporting a browser check, state the URL/route, viewport sizes, which branch was
followed and whether there were console/network errors. A local dev server is not a production-build
test.

## 4. Accessibility and motion

- Interactive menu items should be real buttons/links (the provided `Item` is interactive) and
  must have a visible focus state.
- Do not rely on color alone for a choice state or notification.
- Provide readable contrast against the dialog/menu background.
- Respect `prefers-reduced-motion` in host CSS; avoid forcing large decorative animations when the
  user requests reduced motion.
- Keep text large enough at the configured stage size and make sure `Texts` auto-fit does not
  shrink text below legibility in a cramped layout.
- Give images informative `alt` text where they convey story content; decorative elements should
  be hidden from assistive technologies.

## 5. Ship in the host application

NarraLeaf React is a web player, not a desktop/mobile packager and not a visual editor. Deploy the
host app the same way as any React application:

- Vite: serve `dist/` as static files (configure the host rewrite for SPA routes if needed).
- Next.js: deploy the built Next application normally; keep server/client boundaries intact.
- Set asset caching for large backgrounds, sprites and audio at the CDN/host layer.
- Keep `public/` paths relative to the configured base path when the app is served from a subpath.
- Keep save storage, auth, cross-device sync and schema migration in the host service.

If the user requested a feature outside these boundaries (visual editing, desktop installers,
accounts, cloud saves), say so explicitly rather than presenting a mock as complete.

## 6. Handoff checklist

Before finishing, verify all of these:

- [ ] `Game` is created once, outside render or in a `useState` initializer.
- [ ] `GameProviders` wraps `Player` and every player hook consumer.
- [ ] Next.js files that use browser-only player APIs start with `"use client"`.
- [ ] `Player.onReady` calls `liveGame.newGame()`.
- [ ] Loading UI is gated by `onFirstSceneReady`, not only `onPreloadComplete`.
- [ ] Story actions live in one `scene.action([...])` call per scene.
- [ ] Removed config names and `Sound.sync` are absent.
- [ ] Type-check and production build pass.
- [ ] Browser smoke test covers at least one choice and one non-default branch.
- [ ] Save/load validates data and handles errors (if implemented).
- [ ] Any used 1.5.1 feature (`captureImage`, `registerWordRenderer`, custom `preload`, parallax or
      cache controls) is covered by the browser smoke test.
- [ ] No placeholder asset is left unmentioned.
