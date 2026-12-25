# Build, install, release, list in the store

## Build and check (every iteration)

From the plugin directory:

```bash
yarn typecheck                                        # tsc --noEmit
yarn build                                            # dist/: manifest.json + main.js/runtime.js (+ icon, agent guide)
node <skill>/scripts/check-plugin.mjs .               # auxiliary manifest, declaration, class, design and copy checks
```

Fix every error before handing anything to the user. `yarn dev` builds unminified with sourcemaps
for debugging.

## Install it in Studio (the user does this)

Installing needs the author's approval in Studio's own window; an agent cannot click it and must
never try. Tell the user, in one short block:

1. Studio: **Launcher → Plugins → Install from folder** (the workspace's Plugins panel has the same
   button), choose the plugin's `dist/` folder.
2. Approve the permissions Studio lists. The plugin is enabled.
3. Open (or reopen) a project.

`dist/` is exactly the folder the release zip holds, so installing it tests what will ship.

## Iterating on an installed plugin

- **Reinstall the same folder** after a rebuild. Studio overwrites the installed copy, and keeps the
  author's grant as long as the new manifest asks for no more than before.
- **Reload the code.** In the workspace's Plugins panel, open the plugin row's menu and choose
  **Reload in this workspace**. Every load imports the entry afresh, so the rebuilt code runs even
  with the same version number; there is no need to bump the version or reopen the project.
- **Leftovers:** listeners the plugin attached to `window` itself, or global patches, are not
  reclaimed by a reload. If behaviour from an old build lingers, use **Restart** on the banner the
  Plugins panel shows after a plugin change.
- **Runtime side:** start Dev Mode again after reinstalling.
- **Errors:** a plugin that fails to load shows its error in the Plugins panel (fix, rebuild,
  reinstall, then **Retry** in its row menu). Runtime errors and `app.game.log` lines are in the Dev Mode
  console. The workspace window's DevTools console shows studio-entry errors.

### Verifying through MCP, when the NarraLeaf tools are connected

If Studio's agent tools are available in this session (see the `narraleaf-make-game` skill for
connecting them), check the plugin from the agent side after the user has installed it:

- `blueprint_nodes` / `blueprint_node` list the plugin's nodes when they registered.
- `story_commands` lists the plugin's registered story actions. `ui_widgets` only inspects already
  registered widget types and is not evidence that a third-party plugin added a widget.
- `console_read` shows load errors and log lines.
- `playtest_start` + `playtest_screenshot` exercise the runtime half (overlays, story lines and
  inline text effects) in a real game session.
- The plugin's own agent tools appear as `<plugin_id>__<tool>`.

Panels and editor tabs cannot be screenshotted through MCP; ask the user to look, or to send a
screenshot, before calling the UI finished.

## Release from the plugin's own repository

Only when the user asks to publish. Each of these steps is visible to others: confirm before
creating a repository, pushing, tagging or opening a pull request.

1. Make sure `manifest.json` and `package.json` carry the same new `version`, the README says what
   the plugin does, and `yarn.lock` is committed (the workflow installs with `--immutable`).
2. Push the repository to GitHub (public, so the registry can review it).
3. Tag and push: `git tag v1.0.0 && git push origin v1.0.0`. The template's
   `.github/workflows/release.yml` type-checks, builds, packages `.out/<id>-<version>.zip` (one
   folder named after the id) and attaches it to a GitHub release.
4. The release asset URL is
   `https://github.com/<owner>/<repo>/releases/download/v<version>/<id>-<version>.zip`.

Anyone can install that zip by hand (unzip, Install from folder). Listing in Studio's store is a
separate, reviewed step.

## List it in Studio's plugin store

The registry is https://github.com/NarraLeaf/Plugins (branch `master`). It holds no source, only a
registration per plugin, and republishes the reviewed zip as its own release.

```bash
gh repo fork NarraLeaf/Plugins --clone && cd Plugins
git checkout -b register/<id>-<version>
node scripts/register.mjs <zip-url> --license MIT --category ui
#   or: --from-package <path-to-plugin>/package.json  (reads license, categories, keywords, homepage,
#       studioVersion and the store listing locales from the `narraleaf` block)
node scripts/validate.mjs <id>
node scripts/verify-packages.mjs <id>
node scripts/generate-index.mjs
git add plugins/<id> index.json && git commit -m "register: <id> <version>"
gh pr create --base master
```

- Categories: `blueprint`, `ui`, `assets`, `story`, `workflow`, `integration`, `theme`, `other`.
- `plugins/<id>/plugin.json` takes `repository`, `download`, `license`, `categories`, and optionally
  `keywords`, `homepage`, `studioVersion` (a semver range Studio enforces, e.g. `>=2.0.0`) and
  `locales` (store listing by BCP-47 tag: `{ "zh-CN": { "name", "description" } }`).
- Fill in the pull request template with **one reason per permission**. Reviewers read behaviour and
  permissions, and look hardest at what an update adds.
- A published version never changes: a different zip under the same version is refused. Bump it.
- Updates: new release in the plugin repository, then `node scripts/register.mjs <new-zip-url>` (the
  rest of `plugin.json` is kept) and a new pull request.

## Versioning

patch for fixes; minor for new nodes, effects, story actions or optional pins; major for removing
or renaming a contributed type or pin, or changing what an existing node does to a saved graph.
