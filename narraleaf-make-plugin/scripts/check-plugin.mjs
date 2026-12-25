#!/usr/bin/env node
/**
 * Static checks for a NarraLeaf Studio plugin repository, run before building a release.
 *
 *   node check-plugin.mjs <plugin-dir> [--classes <dir-with-workspace.txt-and-runtime.txt>]
 *
 * This is an auxiliary check, not Studio's complete manifest validator. It does not reject
 * unknown `contributes` keys or reproduce every schema rule; Studio's installer is authoritative.
 *
 * What it checks (errors fail the run, warnings do not):
 *
 *  1. manifest.json: basic shape, id and version patterns, entries, declared files present, and
 *     the package.json version agreeing with it.
 *  2. Blueprint-node ids: every `${PLUGIN_ID}.x` / `${app.plugin.id}.x` written as a `type:` in
 *     the source is declared in contributes.blueprintNodes (Studio throws at load otherwise).
 *  3. Tailwind classes: a plugin ships no CSS. Its markup can only use classes Studio's own
 *     stylesheet already contains - the workspace stylesheet for editor UI, the game's stylesheet
 *     for anything the runtime entry draws. A class missing from it does nothing, silently.
 *  4. Studio's design rules (docs/design-system.md): no arbitrary hex, no raw palette colours, no
 *     arbitrary px font sizes, no bare `rounded`, no `uppercase`, no native `title=` tooltips, no
 *     `focus:ring` on native controls.
 *  5. Interface copy: no em dashes, no bracketed plurals, no Chinese sentence-final 。 in strings.
 *
 * The class lists in ../assets/studio-classes were read out of a released Studio. To check against
 * the Studio you have installed, regenerate them with extract-studio-classes.mjs.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const pluginDir = argv.find(arg => !arg.startsWith("--") && argv[argv.indexOf(arg) - 1] !== "--classes");
if (!pluginDir) {
    console.error("usage: node check-plugin.mjs <plugin-dir> [--classes <dir>]");
    process.exit(2);
}
const classesAt = argv.indexOf("--classes");
const classesDir = classesAt >= 0 ? path.resolve(argv[classesAt + 1]) : path.resolve(here, "..", "assets", "studio-classes");

const root = path.resolve(pluginDir);
const errors = [];
const warnings = [];
const error = (where, message) => errors.push(`${where}: ${message}`);
const warn = (where, message) => warnings.push(`${where}: ${message}`);
const rel = file => path.relative(root, file) || ".";

function readJson(file) {
    try {
        return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (cause) {
        error(rel(file), `not readable as JSON (${cause.message})`);
        return null;
    }
}

// ---- 1. manifest --------------------------------------------------------------------------------
const PLUGIN_ID_PATTERN = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const HAND_WRITTEN_PERMISSION_KINDS = new Set(["filesystem", "api"]);

const manifestPath = path.join(root, "manifest.json");
if (!fs.existsSync(manifestPath)) {
    console.error(`No manifest.json in ${root}`);
    process.exit(2);
}
const manifest = readJson(manifestPath) ?? {};
const id = typeof manifest.id === "string" ? manifest.id : "";
const contributes = manifest.contributes && typeof manifest.contributes === "object" ? manifest.contributes : {};

if (manifest.manifestVersion !== 2) error("manifest.json", "manifestVersion must be 2");
if (!PLUGIN_ID_PATTERN.test(id)) error("manifest.json", `id "${id}" must look like publisher.plugin-name (lowercase, [a-z0-9-], at least one dot)`);
if (typeof manifest.name !== "string" || !manifest.name.trim()) error("manifest.json", "name is required");
if (!VERSION_PATTERN.test(String(manifest.version ?? ""))) error("manifest.json", `version "${manifest.version}" must be x.y.z`);

const entries = manifest.entries && typeof manifest.entries === "object" ? manifest.entries : {};
for (const key of Object.keys(entries)) {
    if (key !== "studio" && key !== "runtime") error("manifest.json", `entries.${key} is not a target; use "studio" and/or "runtime"`);
}
if (!entries.studio && !entries.runtime) error("manifest.json", "entries must declare studio and/or runtime");

const runtimeOnlyKeys = ["runtimeCapabilities", "sidecars", "externalLinks", "network"];
for (const key of runtimeOnlyKeys) {
    if (Array.isArray(contributes[key]) && contributes[key].length > 0 && !entries.runtime) {
        error("manifest.json", `contributes.${key} requires a runtime entry`);
    }
}
for (const permission of Array.isArray(manifest.permissions) ? manifest.permissions : []) {
    if (!HAND_WRITTEN_PERMISSION_KINDS.has(permission?.kind)) {
        error("manifest.json", `permissions may only hold "filesystem" and "api" entries; "${permission?.kind}" is derived from contributes and refused when written by hand`);
    }
}
for (const [code, text] of Object.entries(manifest.localized ?? {})) {
    if (/[-_]/.test(code) && ["zh-CN", "zh-TW", "zh_CN", "ja-JP", "en-US"].includes(code)) {
        warn("manifest.json", `localized["${code}"] never matches: Studio compares interface codes exactly ("en", "zh", "ja")`);
    }
    if (!text || (typeof text.name !== "string" && typeof text.description !== "string")) {
        error("manifest.json", `localized["${code}"] needs a name or a description`);
    }
}
if (Array.isArray(contributes.widgets) && contributes.widgets.length > 0) {
    warn("manifest.json", "contributes.widgets is for built-in Studio plugins; third-party framed plugins cannot register an editor-side widget surface");
}
for (const listKey of ["blueprintNodes", "widgets", "inlineTextEffects", "runtimeData", "tests", "reservedSaveIds"]) {
    for (const value of Array.isArray(contributes[listKey]) ? contributes[listKey] : []) {
        if (typeof value !== "string" || !value.startsWith(`${id}.`)) {
            error("manifest.json", `contributes.${listKey} entry "${value}" must start with "${id}."`);
        }
    }
}

const pkgPath = path.join(root, "package.json");
if (fs.existsSync(pkgPath)) {
    const pkg = readJson(pkgPath);
    if (pkg && pkg.version !== manifest.version) {
        error("package.json", `version ${pkg.version} differs from manifest.json ${manifest.version} (the packager refuses this)`);
    }
}

const srcDir = path.join(root, "src");
function sourceFor(entry) {
    const { name } = path.parse(entry);
    for (const ext of [".tsx", ".ts", ".jsx", ".js"]) {
        const candidate = path.join(srcDir, name + ext);
        if (fs.existsSync(candidate)) return candidate;
    }
    return null;
}
const entrySources = {};
for (const target of ["studio", "runtime"]) {
    if (typeof entries[target] === "string") {
        const source = sourceFor(entries[target]);
        if (source) entrySources[target] = source;
        else error("manifest.json", `entries.${target} is "${entries[target]}" but there is no src/${path.parse(entries[target]).name}.{tsx,ts,jsx,js} for build.mjs to bundle`);
    }
}
for (const declared of [manifest.icon, contributes.agentGuide]) {
    if (typeof declared === "string" && declared.trim() && !fs.existsSync(path.join(root, declared.trim()))) {
        error("manifest.json", `declares "${declared}" but the file is missing (Studio refuses the package)`);
    }
}

// ---- source walk ----------------------------------------------------------------------------------
function resolveImport(fromFile, spec) {
    const base = path.resolve(path.dirname(fromFile), spec);
    const tries = [base, ...[".tsx", ".ts", ".jsx", ".js", ".mjs"].map(ext => base + ext),
        ...["index.tsx", "index.ts", "index.js"].map(name => path.join(base, name))];
    return tries.find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile()) ?? null;
}
function reachable(entryFile) {
    const seen = new Set();
    const stack = entryFile ? [entryFile] : [];
    while (stack.length) {
        const file = stack.pop();
        if (seen.has(file)) continue;
        seen.add(file);
        const text = fs.readFileSync(file, "utf8");
        for (const match of text.matchAll(/(?:from\s+|import\s*\(?\s*)["'](\.{1,2}\/[^"']+)["']/g)) {
            const next = resolveImport(file, match[1]);
            if (next) stack.push(next);
        }
    }
    return seen;
}
const studioFiles = reachable(entrySources.studio);
const runtimeFiles = reachable(entrySources.runtime);
const allFiles = new Set([...studioFiles, ...runtimeFiles]);

// String literals with their line numbers. Template literals keep their static parts.
function stringLiterals(text) {
    const out = [];
    const re = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;
    for (const match of text.matchAll(re)) {
        const value = (match[1] ?? match[2] ?? match[3] ?? "").replace(/\$\{[^}]*\}/g, " ");
        const line = text.slice(0, match.index).split("\n").length;
        out.push({ value, line, index: match.index });
    }
    return out;
}
function stripComments(text) {
    return text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");
}

const forbiddenWidgetRegistration = /\bapp\.services\.widgets\.register(?:Many)?\s*\(/;
for (const file of studioFiles) {
    const text = stripComments(fs.readFileSync(file, "utf8"));
    const match = forbiddenWidgetRegistration.exec(text);
    if (match) {
        const line = text.slice(0, match.index).split("\n").length;
        error(`${rel(file)}:${line}`, "third-party framed plugins cannot register editor-side widgets; use app.services.widgets.get/list/has only");
    }
}

// ---- 2. contributed ids ---------------------------------------------------------------------------
const declaredTypes = new Set(contributes.blueprintNodes ?? []);
for (const file of allFiles) {
    const text = stripComments(fs.readFileSync(file, "utf8"));
    const re = /\btype\s*:\s*(?:`\$\{\s*(?:PLUGIN_ID|app\.plugin\.id|[A-Z_]+_ID)\s*\}\.([^`]+)`|["']([^"']+)["'])/g;
    for (const match of text.matchAll(re)) {
        const type = match[1] !== undefined ? `${id}.${match[1]}` : match[2];
        if (!type.startsWith(`${id}.`) || /\$\{/.test(type)) continue;
        if (!declaredTypes.has(type)) {
            const line = text.slice(0, match.index).split("\n").length;
            error(`${rel(file)}:${line}`, `"${type}" is registered but not listed in contributes.blueprintNodes`);
        }
    }
}

// ---- 3 + 4. classes and design rules ---------------------------------------------------------------
function loadClasses(name) {
    const file = path.join(classesDir, name);
    return fs.existsSync(file) ? new Set(fs.readFileSync(file, "utf8").split("\n").filter(Boolean)) : null;
}
const workspaceClasses = loadClasses("workspace.txt");
const runtimeClasses = loadClasses("runtime.txt");
if (!workspaceClasses || !runtimeClasses) warn("classes", `class lists not found in ${classesDir}; class check skipped`);

const TAILWIND_ROOTS = /^(?:bg|text|border|divide|rounded|ring|outline|shadow|fill|stroke|p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|-m|-mx|-my|-mt|-mb|-ml|-mr|gap|gap-x|gap-y|space-x|space-y|w|h|min-w|min-h|max-w|max-h|size|inset|inset-x|inset-y|top|left|right|bottom|-top|-left|-right|-bottom|z|flex|grid|grid-cols|grid-rows|col|row|items|justify|content|self|place|order|basis|grow|shrink|font|leading|tracking|whitespace|break|truncate|line-clamp|overflow|overflow-x|overflow-y|opacity|cursor|select|pointer-events|transition|duration|ease|delay|animate|scale|rotate|translate|-translate|origin|aspect|object|decoration|underline|italic|uppercase|lowercase|capitalize|normal-case|sr-only|hidden|block|inline|inline-block|inline-flex|inline-grid|contents|table|absolute|relative|fixed|sticky|static|visible|invisible|isolate|backdrop|blur|from|via|to|accent|caret|resize|scroll|snap|touch|will-change|tabular-nums|antialiased|align|list|indent|columns|float|clear|box|appearance|nl)(?:-|$)/;
function classLike(token) {
    if (!token || token.length > 80) return false;
    const bare = token.replace(/^!/, "").split(":").pop();
    return TAILWIND_ROOTS.test(bare) && /^[!a-z0-9\-:/.[\]%#()_,]+$/i.test(token);
}

const RAW_PALETTE = /^(?:[a-z-]+:)*(?:bg|text|border|ring|divide|fill|stroke|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}(?:\/\d+)?$/;

for (const file of allFiles) {
    const raw = fs.readFileSync(file, "utf8");
    const text = stripComments(raw);
    const inStudio = studioFiles.has(file);
    const inRuntime = runtimeFiles.has(file);
    // Studio's design rules are for the editor's own UI. A file the runtime entry also reaches draws
    // the game (for example an overlay or inline text effect shared by both entries), which follows
    // the author's game design.
    const editorOnly = inStudio && !inRuntime;
    const where = line => `${rel(file)}:${line}`;

    // The JSX element a string literal sits in, when it is an attribute value (className="...").
    const enclosingTag = index => {
        const open = text.lastIndexOf("<", index);
        if (open < 0) return null;
        // A ">" between the tag's "<" and the string closes the tag, unless it is an arrow's "=>".
        for (let at = text.indexOf(">", open); at >= 0 && at < index; at = text.indexOf(">", at + 1)) {
            if (text[at - 1] !== "=") return null;
        }
        return /^<([A-Za-z][\w.]*)/.exec(text.slice(open))?.[1] ?? null;
    };
    const NATIVE_CONTROLS = new Set(["button", "input", "select", "textarea"]);

    for (const { value, line, index } of stringLiterals(text)) {
        const tokens = value.split(/\s+/).filter(Boolean);
        if (tokens.length === 0) continue;
        const classTokens = tokens.filter(classLike);
        // A class list is a string whose words are (mostly) classes; prose is skipped.
        if (classTokens.length > 0 && classTokens.length >= Math.ceil(tokens.length * 0.6)) {
            for (const token of classTokens) {
                const bare = token.replace(/^!/, "");
                if (inStudio && workspaceClasses && !workspaceClasses.has(bare)) {
                    error(where(line), `class "${token}" is not in Studio's workspace stylesheet; it will do nothing (pick an existing class, or use an inline style)`);
                }
                if (inRuntime && runtimeClasses && !runtimeClasses.has(bare)) {
                    error(where(line), `class "${token}" is not in the game's stylesheet; it will do nothing in Dev Mode and the shipped game (use an inline style)`);
                }
                if (editorOnly) {
                    if (/\[#|#[0-9a-f]{3,8}\]/i.test(bare)) error(where(line), `"${token}": arbitrary hex colour; use a semantic token (bg-surface-raised, text-fg-muted, border-edge, bg-primary/15 ...)`);
                    else if (RAW_PALETTE.test(bare)) error(where(line), `"${token}": raw palette colour; use a semantic token`);
                    if (/(?:^|:)text-\[\d+(?:\.\d+)?px\]$/.test(bare)) error(where(line), `"${token}": arbitrary font size; the scale is text-2xs / text-xs / text-sm / text-base`);
                    if (/(?:^|:)rounded$/.test(bare) || /(?:^|:)rounded-\[/.test(bare)) error(where(line), `"${token}": bare or arbitrary radius; controls rounded-md, overlays rounded-lg, pills rounded-full`);
                    if (/(?:^|:)uppercase$/.test(bare)) error(where(line), `"${token}": no ALL-CAPS labels in Studio`);
                    if (/(?:^|:)(?:bg|text|border)-(?:white|black)(?:\/\d+)?$/.test(bare)) warn(where(line), `"${token}": raw white/black; only modal backdrops and media overlays keep these`);
                    if (/^focus(?:-visible)?:ring/.test(bare) && NATIVE_CONTROLS.has(enclosingTag(index) ?? "")) warn(where(line), `"${token}": ring classes are removed from <button>/<input>/<select> by Studio's global focus rule; use focus:border-primary or nl-focus-ring there`);
                    if (/(?:^|:)text-white$/.test(bare)) warn(where(line), `"${token}": on bg-primary use text-on-primary (the accent colour is user-chosen)`);
                }
            }
            continue;
        }
        // ---- 5. copy (prose strings) ----
        if (/[—–]|——/.test(value) && /[A-Za-z一-鿿぀-ヿ]/.test(value)) {
            warn(where(line), `dash in interface copy: "${value.slice(0, 60)}"; split it into two sentences`);
        }
        if (/\w\(s\)/.test(value)) warn(where(line), `bracketed plural in "${value.slice(0, 60)}"; use separate one/many messages`);
        if (/[一-鿿][。]$/.test(value.trim())) warn(where(line), `Chinese interface string ends in 。: "${value.slice(0, 40)}"`);
    }

    if (editorOnly) {
        const nativeTitle = /<(?:div|span|button|a|img|input|li|p|section|label|svg|ui\.Button|ui\.IconButton)\b[^<>]*?\stitle=/g;
        for (const match of text.matchAll(nativeTitle)) {
            const line = text.slice(0, match.index).split("\n").length;
            warn(where(line), "native title= tooltip; Studio uses data-tip=\"...\" (plus aria-label on icon-only controls)");
        }
        for (const match of text.matchAll(/\bstyle=\{\{[^}]*#[0-9a-fA-F]{3,8}\b/g)) {
            const line = text.slice(0, match.index).split("\n").length;
            error(where(line), "hex colour in an inline style; editor UI uses rgb(var(--nl-...)) tokens or token classes");
        }
    }
}

// ---- report ---------------------------------------------------------------------------------------
for (const line of errors) console.log(`error   ${line}`);
for (const line of warnings) console.log(`warning ${line}`);
console.log(`\n${errors.length} error(s), ${warnings.length} warning(s) in ${id || root}`);
process.exit(errors.length > 0 ? 1 : 0);
