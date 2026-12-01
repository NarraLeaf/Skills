# Where this template comes from

A copy of `template/` in [NarraLeaf/Plugins](https://github.com/NarraLeaf/Plugins) at `master`
commit `1f9e9af` (2026-12-01), without its `yarn.lock` (the scaffold renames the package, so a fresh
`yarn install` writes the lockfile; commit it, because the release workflow installs with
`--immutable`).

`scripts/scaffold.mjs` copies this folder and rewrites the id, names, entries and `src/`. Do not
edit the files here to suit one plugin; edit the copy the scaffold made.

To refresh it, copy `template/` from the registry's `master` again, delete `yarn.lock`, and update
the commit above.
