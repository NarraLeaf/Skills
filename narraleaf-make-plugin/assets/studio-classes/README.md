# Classes Studio's stylesheets define

A plugin ships no CSS. Its markup is styled by the stylesheet Studio already loaded, and Tailwind
only generated the classes Studio's own source uses. A class that is not in these lists does
nothing, with no error anywhere.

| File | Stylesheet | Used by |
|---|---|---|
| `workspace.txt` | `dist/windows/workspace/index.css` | panels, editor tabs, dialogs, widget inspectors, the widget on the editor canvas |
| `runtime.txt` | `dist/runtime/renderer.css` | widget renderers, overlays and inline text effects in Dev Mode, Preview and the shipped game |

A widget's `render` runs in both places, so its classes must be in **both** files.

Read out of NarraLeaf Studio **1.9.0** (macOS release build) on 2026-12-01. Classes come and go
between releases; to check against the Studio you have installed, run:

```bash
node scripts/extract-studio-classes.mjs            # finds the installed app
node scripts/extract-studio-classes.mjs --asar <path/to/app.asar>
```

`scripts/check-plugin.mjs` reads these files.
