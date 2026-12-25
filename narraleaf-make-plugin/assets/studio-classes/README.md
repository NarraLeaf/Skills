# Classes Studio's stylesheets define

A plugin ships no CSS. Its markup is styled by the stylesheet Studio already loaded, and Tailwind
only generated the classes Studio's own source uses. A class that is not in these lists does
nothing, with no error anywhere.

| File | Stylesheet | Used by |
|---|---|---|
| `workspace.txt` | `dist/windows/workspace/index.css` | panels, editor tabs and dialogs; built-in widget inspectors and the widget canvas |
| `runtime.txt` | `dist/runtime/renderer.css` | overlays and inline text effects in Dev Mode, Preview and the shipped game; built-in widget renderers |

A third-party framed plugin uses `workspace.txt` for editor panels, tabs and dialogs, and `runtime.txt`
for runtime overlays and inline text effects. Built-in widget renderers are the only components that
must use **both** files; third-party plugins cannot register widget renderers.

Read out of NarraLeaf Studio **2.0.0** (macOS release build). Classes come and go
between releases; to check against the Studio you have installed, run:

```bash
node scripts/extract-studio-classes.mjs            # finds the installed app
node scripts/extract-studio-classes.mjs --asar <path/to/app.asar>
```

`scripts/check-plugin.mjs` reads these files.
