# Plugin UI: NarraLeaf Studio's design rules

**Read this whole chapter before writing any TSX that renders in the editor** - a panel, an editor
tab, a dialog, a context menu or a story-action field. A plugin's interface sits
inside Studio's own windows, next to Studio's own panels, and an author should not be able to tell
where Studio ends and the plugin begins.

These rules are Studio's own (`docs/design-system.md` and `docs/help-system.md` in the Studio
repository), restated for what a plugin can actually reach. They are not suggestions: the
maintainers reject Studio UI that breaks them, and the registry reviews plugins that are listed
under the NarraLeaf name.

Scope: **editor-side UI only.** What a runtime overlay or an inline text effect draws
*inside the game* is the author's game, styled to the author's design (see "Game-side drawing" at
the end); the Studio tokens and voice do not apply there.

## 0. The constraint that comes first: only classes Studio already has

A plugin bundle carries **no CSS**. Its markup is styled by the stylesheet Studio compiled for its
own windows, and Tailwind only generated the classes Studio's own source happens to use. A class
that is not in that stylesheet **does nothing and reports nothing**: a grid silently collapses to
one column, a gap disappears, a colour stays default. This is the most common way a plugin UI looks
broken, and it is invisible in code review.

- The list of classes the workspace window has is `assets/studio-classes/workspace.txt`; the game's
  is `assets/studio-classes/runtime.txt`. `scripts/check-plugin.mjs` reports every class a plugin
  writes that is not in the right list. **Run it after every UI change.**
- Before reaching for a class, search the list: `grep -x 'gap-2.5' assets/studio-classes/workspace.txt`.
  The usual scale is there (`gap-1/1.5/2/3`, `p-2/3/4`, `px-2/3`, `py-1/1.5/2`, `w-full`, `min-w-0`,
  `flex-1` ...); arbitrary values (`grid-cols-[repeat(...)]`, `w-[137px]`) almost never are.
- When the layout needs a value no class provides (a grid template, an exact width), use an
  **inline `style`** for that one property - `style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}`.
  Colours in inline styles still come from tokens: `style={{ color: "rgb(var(--nl-fg-muted))" }}`.
  Never a hex value.
- The lists were read out of Studio 2.0.0. If the author runs another version, regenerate them with
  `node scripts/extract-studio-classes.mjs` before trusting the check.

## 1. Reuse before you write: the `ui` kit

Import components from `narraleaf-studio/plugin`, never from Studio's internals (`@/...` does not
exist for a plugin):

```tsx
import { ui } from "narraleaf-studio/plugin";
```

| Need | Use |
|---|---|
| Panel layout | `ui.Panel.Root` / `.Header` / `.Toolbar` / `.Section` / `.Row` / `.EmptyState` |
| Buttons | `ui.Button` (`variant`: `primary` `secondary` `ghost` `danger`; `size`: `sm` `md` `lg`), `ui.IconButton` |
| Text entry | `ui.Input` (`leftIcon`, `rightIcon`, `suffix` for units), `ui.TextArea`, `ui.SearchInput`, `ui.InputGroup` (label + error + helper) |
| Choices | `ui.Select` (`options`, `value`, `onChange`), `ui.Combobox`, `ui.SelectGroup` |
| Booleans | `ui.Switch` (`checked`, `onCheckedChange`) |
| Dialogs | `ui.Modal` (`isOpen`, `onClose`, `title`, `size`, `footer`), `ui.ConfirmModal`, `ui.AlertModal`, `ui.ModalHeader/Body/Footer` |
| Right-click menus | `ui.useContextMenu()` + `ui.ContextMenu` + `ui.ContextMenuSeparator` |
| Progress | `ui.Progress`, `ui.ProgressIndeterminate`, `ui.ProgressCircle` |
| Grouping | `ui.Accordion` / `ui.AccordionItem` / `ui.NestedAccordion`, `ui.Card` family, `ui.InteractiveCard` |
| Drag-and-drop line | `ui.DropIndicator` (its parent must be `relative`) |
| Picking project assets | `ui.AssetSelector` (`visible`, `assetType`, `multiple`, `onConfirm`, `onClose`) |
| Words a player reads | `ui.WordsField` (written directly, or a translation key; value `{ text, key }`) |
| Read-only projects | `ui.useFreezeGuard()` (section 8) |

Prop names are the ones listed; when unsure, the types in `node_modules/narraleaf-studio` are the
truth (`ButtonProps`, `SelectProps`, `ModalProps` ... are exported).

Studio has more components than the kit exports - `ToolbarButton`, `Badge`, `FieldLabel`,
`SectionTitle`, `SectionCard`, `PanelHeader`, `TabStrip`, `Checkbox`. A plugin cannot import them.
When you need one, **copy its exact classes from section 5** instead of inventing a look.

## 2. Colour: semantic tokens only

Studio has a dark and a light theme, switched in pure CSS, and the accent colour is chosen by the
author. Write tokens; never write a colour.

| Role | Classes |
|---|---|
| Surfaces, deepest to most raised | `bg-surface-canvas`, `bg-surface-sunken`, `bg-surface` (panels), `bg-surface-raised` (cards, inputs, menus), `bg-surface-overlay` (popovers) |
| Text | `text-fg` (primary), `text-fg-muted` (secondary, labels), `text-fg-subtle` (meta, placeholders) |
| Borders only | `border-edge`, `border-edge-subtle` (weak dividers), `border-edge-strong`; `divide-edge` |
| Fills only | `bg-fill` (hover, secondary button), `bg-fill-subtle` (card and input ground), `bg-fill-strong` |
| Accent | `bg-primary` + `text-on-primary` on solid accent; `text-primary` / `border-primary` for accent text and lines on a surface; `bg-primary/15` for selection |
| States | `text-danger` `text-success` `text-warning`, with `/10` grounds and `/30`-`/40` borders (`bg-danger/10 border-danger/40`) |

Forbidden: hex (`bg-[#1e1f22]`), raw palette (`text-gray-400`, `bg-blue-500`), raw white/black
alpha (`bg-white/10`), `text-white` on `bg-primary` (use `text-on-primary`; a light accent would
make white unreadable). Do not mirror the theme in JavaScript - `matchMedia` never fires its change
event in Studio. `edge` tokens are for borders and `fill` tokens are for backgrounds; do not swap
them.

Info states reuse `primary`. Blueprint binding is `binding` (`text-binding`); do not use it for
anything else.

## 3. Shape and size

**Radius.** Controls (buttons, inputs, menu rows, small badges) `rounded-md`. Bordered cards and
section boxes inside a panel `rounded-md` too. Floating overlays (modals, popovers) `rounded-lg`.
Pills, switches, avatars `rounded-full`. Checkboxes and tiny thumbnails `rounded-sm`. Never bare
`rounded`, never `rounded-[6px]`, and a nested box never has a larger radius than its parent.

**Control height.** One scale: `sm` 28px, `md` 36px, `lg` 40px. Panels, toolbars and inspector rows
use **`sm`**; dialogs and forms use `md` (the components' default); `lg` is rare. Every control in a
row gets the **same `size`**, and that alone makes them equal height - never pin `h-9` or
`min-h-[34px]` yourself. A hand-written square icon button is `h-7 w-7` (sm) or `h-6 w-6` (the
toolbar's denser step).

**Font size.** `text-2xs` (11px) is the only small size; then `text-xs` (12), `text-sm` (14),
`text-base` (16). Never `text-[10px]`.

**Spacing and motion.** The Tailwind scale (`gap-1/2/3`, `p-2/3/4`). Transitions `duration-150` for
small interactions, `duration-200` for overlays. Nothing bounces, nothing pulses for attention.

## 4. Text levels

Five levels, two densities. **panel** is a side panel or inspector; **page** is a dialog, an editor
tab that reads like a page, or a settings-like view. Copy the classes exactly:

| Level | What it is | panel | page |
|---|---|---|---|
| title | panel header, dialog title | `text-sm font-semibold text-fg` | `text-base font-semibold text-fg` |
| section | name of a group of fields | `text-xs font-semibold text-fg` | `text-sm font-semibold text-fg` |
| nested section | a sub-group inside a section | `text-2xs font-semibold text-fg` | `text-xs font-semibold text-fg` |
| item | a row, a card title, list text | `text-xs text-fg` | `text-sm text-fg` |
| label | the name beside or above a control | `text-2xs text-fg-muted` | `text-xs text-fg-muted` |
| meta | a count, a size, a time, one-line expectation | `text-2xs text-fg-subtle` | `text-xs text-fg-subtle` |

- Titles, sections and items are always `text-fg`. A heading is never dimmer than what it heads.
- Two neighbouring levels differ in at least two ways (size, weight, colour, spacing, container).
- One style per level. A collapsible section is a section title with a chevron, not a grey bar.
- At most two containers deep: the panel, then one bordered box. No card inside a card. A group's
  name goes outside its box. Read-only key/value pairs get no box and no colon.
- A count follows its name as meta text: `Backgrounds 4`. No brackets, no "items".

`ui.Panel.Header` already renders the panel title level, and `ui.Panel.Section` a section title
(`text-xs font-semibold`).

## 5. Recipes (copy these classes)

**Panel skeleton.**

```tsx
<ui.Panel.Root padded={false}>
  <ui.Panel.Header className="px-3 pt-3" title={tr.t("title")} actions={/* sm ghost buttons */ null} />
  <ui.Panel.Toolbar className="px-3">
    <ui.SearchInput size="sm" fullWidth placeholder={tr.t("search")} value={query} onChange={e => setQuery(e.target.value)} />
  </ui.Panel.Toolbar>
  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">{/* list */}</div>
</ui.Panel.Root>
```

`ui.Panel.Root` is `h-full min-h-0 bg-surface text-fg flex flex-col overflow-hidden` with `p-3`
unless `padded={false}`. The panel itself never scrolls; its list does
(`min-h-0 flex-1 overflow-y-auto overscroll-contain`).

**List row** (selectable, with hover-revealed actions):

```tsx
<div
  role="button"
  tabIndex={0}
  className={cn(
    "group flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-xs cursor-default",
    selected ? "bg-primary/15 text-fg" : "text-fg hover:bg-fill",
  )}
>
  <Icon size={14} className="shrink-0 text-fg-muted" />
  <span className="min-w-0 flex-1 truncate">{item.name}</span>
  <span className="shrink-0 text-2xs text-fg-subtle tabular-nums">{item.count}</span>
  <div className="flex shrink-0 items-center gap-1 opacity-0 group-hover:opacity-100">{/* xs icon buttons */}</div>
</div>
```

Hover is `hover:bg-fill` (`hover:bg-fill-subtle` on an already tinted ground). Selection is
`bg-primary/15 text-fg`; a navigation list may add `border-l-2 border-primary`. `cn` here is a
two-line local helper (`parts.filter(Boolean).join(" ")`); the kit does not export one.

**Toolbar icon button** (Studio's `ToolbarButton`):

```tsx
<button
  type="button"
  aria-label={tr.t("addEntry")}
  data-tip={tr.t("addEntry")}
  className={cn(
    "grid h-7 w-7 place-items-center rounded-md transition-colors cursor-default",
    active ? "bg-fill text-fg" : "text-fg-muted hover:bg-fill hover:text-fg",
    "disabled:opacity-50 disabled:cursor-not-allowed",
  )}
>
  <Plus size={14} />
</button>
```

`h-6 w-6` for the denser toolbar step. Add `border border-edge` only when the button must read as
a field.

**Bordered section box** (Studio's `SectionCard`):

```tsx
<div className="rounded-md border border-edge bg-fill-subtle">
  <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3 py-2">
    <div className="min-w-0 text-xs font-semibold text-fg">{title}</div>
    {actions}
  </div>
  <div className="p-3">{children}</div>
</div>
```

**Field label** (Studio's `FieldLabel`): `<label className="text-2xs text-fg-muted">`. Never
uppercase, never bold.

**Form row in a panel**: `ui.Panel.Row` with `label` and `control`; the control is `size="sm"`.
Units go in `ui.Input`'s `suffix`, not in a separate span.

**Status badge** (Studio's `Badge`) - only for a real state, never to decorate a value:

```tsx
<span className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-2xs font-medium leading-none border-warning/30 bg-warning/10 text-warning">
  {tr.t("unsaved")}
</span>
```

Tones: neutral `border-edge bg-fill-subtle text-fg-muted`; primary `border-primary/30 bg-primary/10 text-primary`;
danger `border-danger/40 bg-danger/10 text-danger`; success `border-success/30 bg-success/10 text-success`.

**Tabs** (Studio's `TabStrip`):

```tsx
<div role="tablist" className="flex items-stretch border-b border-edge">
  {tabs.map(tab => (
    <button
      key={tab.id}
      role="tab"
      aria-selected={tab.id === activeId}
      className={cn(
        "relative inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-2xs transition-colors cursor-default",
        tab.id === activeId ? "text-fg" : "text-fg-muted hover:bg-fill-subtle hover:text-fg",
      )}
      onClick={() => setActiveId(tab.id)}
    >
      {tab.label}
      {tab.id === activeId && <span className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-primary" />}
    </button>
  ))}
</div>
```

**Empty state**: `ui.Panel.EmptyState` with a title and at most one action. The title states the
state ("No entries"); it does not explain the feature.

**Editor tab** (opened with `app.services.ui.editors.open`): the root is
`flex h-full min-h-0 flex-col bg-surface text-fg`; a top bar of `sm` controls separated by
`border-b border-edge px-3 py-2`; content scrolls below. Use page density for its text. Anchor
content to the top; do not centre a height-capped surface in a tall tab.

**Dialog**: `ui.Modal` with `title` and a `footer` of `ui.Button`s (secondary cancel, primary or
danger confirm, in that order on the right). `size="sm"` for a confirmation, `md` for a form.

**Booleans**: settings and properties are `ui.Switch`. A checkbox is only for "is this item in the
set" or "I agree"; write a bare `<input type="checkbox" className="rounded-sm" />` (Studio's global
rule draws it) with `cursor-default`, never a custom box.

**Icons**: `lucide-react` (Studio's icon set), bundled into the plugin. 16px in a panel's rail
icon and title, 14px in rows and toolbars, 12-13px inside small buttons. Icons carry meaning before
words: never give a non-destructive action an undo, revert or trash icon.

## 6. Interaction states

- **hover**: `hover:bg-fill` on rows and icon buttons (`hover:bg-fill-subtle` for a lighter step).
  Never `hover:bg-edge`.
- **focus**: on `<div>`/`<span role="button">` use
  `focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50`. On native
  `<button>`, `<input>`, `<select>` Studio's global CSS strips rings (`outline: none !important;
  box-shadow: none !important`), so a ring there is dead code: use `focus:border-primary` on a
  bordered control or the class `nl-focus-ring`.
- **selected / active**: `bg-primary/15 text-fg`; tabs get the `bg-primary` underline.
- **disabled**: `disabled:opacity-50 disabled:cursor-not-allowed`. Disabled controls stay visible.
- **cursor**: controls are `cursor-default` (Studio is a desktop tool, not a web page); text fields
  keep the text cursor.

## 7. Tooltips

Native `title=` tooltips are banned in Studio (unthemed, slow, and they cover the pixels being
aimed at). Write `data-tip="..."` on the element; Studio's tooltip layer picks it up anywhere in
the window, plugin markup included. `ui.Button` and the other kit controls pass it through.

- Icon-only controls also need `aria-label` (the tip is not the accessible name). A control with
  visible text gets no `aria-label`.
- A shortcut goes in `data-tip-shortcut`, not in the tip text.
- A rail along an edge opens tips inward: `data-tip-side="right"` on a left-edge strip.
- Disabled controls still carry their `data-tip`.

`title` *props* of kit components (`ui.Panel.Header title`, `ui.Modal title`) are headings, not
tooltips, and are fine.

## 8. Read-only projects (freeze)

A project can be frozen (viewing an old version, a merge, recovery, a live session). Writes are
refused at the storage boundary either way; what the plugin owes the author is not pretending.

```tsx
const guard = ui.useFreezeGuard();
<ui.Button size="sm" {...guard.writes()} onClick={guard.run(addEntry)}>{tr.t("add")}</ui.Button>
```

- Route every control that writes through `guard.writes(ownDisabled?, ownTip?)` (spreads `disabled`
  and `data-tip`), every drag through `guard.gesture(handler)`, every keybinding or dialog confirm
  through `guard.run(handler)`, every context-menu row through `guard.menuRow()`.
- Writing controls are greyed, not hidden. Navigation, selection and reading stay fully usable.
- Outside React: `app.services.workspace.frozen` and `onFreezeChange`.

## 9. Words on the interface

Studio's copy has rules as strict as its pixels. The plugin's own words (panel title, buttons,
empty states, errors) come from `app.services.i18n.createTranslator` with **en, zh and ja** written
for a reader of each language, not translated clause by clause.

Never on any interface string:

- Why it was built this way, or how it works inside (no "store", "document", "node id", "under the
  hood", "serialization").
- Encouragement or narration: no "easily", "powerful", "just", "simply", "seamless", "let's", no
  exclamation marks, no "Sorry".
- Em dashes `—` or Chinese dashes `——`. Split the sentence.
- ALL CAPS labels (`uppercase`), decorative chips around a value that is merely displayed, rows of
  chips.
- Bracketed plurals (`file(s)`): write a "one" and a "many" message.
- A roadmap: no "not yet", "coming soon", "for now". Describe the product that is installed.
- Explanatory paragraphs in a panel. A panel shows state and controls; helper text is clutter.
  If something needs explaining, it belongs in the plugin's README, not on screen.

Shape:

- **A title is a noun phrase** that ends in nothing: "Unlocked entries", not "Your unlocked entries."
- **A pair of values is drawn as a pair**: `Width (320 → 640)`.
- **A failure is a state**: "This file could not be read." Not an apology, not an explanation.
- **Name a control by the state it produces**; a control that leaves a mode is named after the mode
  it leaves.
- English: labels end in nothing; a one-line expectation is a sentence with a full stop. American
  spelling on the interface ("color", "behavior").
- Chinese (`zh`): professional, not colloquial; **no sentence-final 。** on hints, placeholders,
  empty states or buttons (commas and 「…」 are fine); 「该/本」 not 「这个」; no 「了/吧/呢」; quote
  author data as “{name}” and node names as 「…」.
- Japanese (`ja`): plain form (常体), not です・ます; no sentence-final 。 on labels.
- Use the terms Studio already uses: asset / 资产 / アセット, scene / 场景 / シーン, blueprint /
  蓝图 / ブループリント, page / 页面 / ページ, translation key / 翻译键 / 翻訳キー.
- Never show an internal id (a UUID, an asset id) as a label. Fall back to a name, a type or
  "Untitled ...".

## 10. Framed UI constraints

A third-party studio entry runs in its own frame. Before writing TSX, read the framed execution
model in `studio-api.md`: the workspace `window`, `document`, React tree and Studio modules are not
available. A panel or editor tab moved to another dock is remounted, so `useState` is lost; keep
durable state in a module variable or `app.services.storage`. Use `element.ownerDocument` and
`element.ownerDocument.defaultView` for view-local DOM work. Modals, menus, tooltips and
notifications are drawn by Studio with author-action, focus, clipboard and rate limits. `when` is a
string expression, not a function.

## 11. Layout behaviour

- **Never stack bars.** One toolbar, one status line. An action row plus a chip row plus a metadata
  row along one edge reads as machine-made.
- **One way to do each thing.** One "add" control, drag for order, delete inside the row or its
  context menu.
- Hover-revealed row actions (`opacity-0 group-hover:opacity-100`) over permanent icon clutter.
- Panels are narrow (often 260-320px): everything truncates (`min-w-0 truncate`), nothing scrolls
  horizontally.
- A list with more than one independent section that must be visible at once uses accordions or
  two scroll regions; the panel itself never scrolls as a whole.
- Workspace surfaces can be translucent over a background image the author set: draw separations
  with borders (`border-edge`), not by filling large areas with a surface colour.

## 12. Before you call the UI done

1. `node scripts/check-plugin.mjs <plugin-dir>` reports no errors (classes exist, no forbidden
   classes, no `title=` tooltips, no dashes in copy).
2. Every control in each row has the same `size`; panel controls are `sm`.
3. Every writing control goes through the freeze guard.
4. en, zh, ja messages exist for every string, and the zh strings end without 。.
5. It works in both themes: nothing written as a colour.
6. Look at it in Studio (the user installs it; see `publish.md`). A missing class is only certain
   when you see it.

## Game-side drawing

An overlay (`app.game.ui.overlay.mount`) and an inline text effect draw the game, not the editor:

- The game must look the same on every player's machine. Do not use Studio's theme tokens for game
  visuals unless you mean their fixed dark values; prefer component props and inline styles.
- Classes must exist in `runtime.txt`. Inline styles avoid the question entirely.
- Never hard-code player-facing words: read them with `app.game.locale.text(key)` /
  `words(id, text)`.
- Size to the element's layout box (`width: 100%; height: 100%`); the author positions it.
