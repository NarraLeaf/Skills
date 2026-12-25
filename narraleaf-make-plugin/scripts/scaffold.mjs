#!/usr/bin/env node
/**
 * Create a new NarraLeaf Studio plugin repository from the bundled template.
 *
 *   node scaffold.mjs --id <publisher.plugin-name> --name "<Display Name>" --dir <target>
 *                     [--description "<one line>"] [--publisher "<Publisher>"]
 *                     [--entries studio,runtime] [--license MIT]
 *                     [--zh-name "<中文名>"] [--zh-description "<中文说明>"]
 *                     [--ja-name "<日本語名>"] [--ja-description "<日本語の説明>"]
 *
 * The template is a copy of `template/` in https://github.com/NarraLeaf/Plugins (see
 * ../assets/template/SOURCE.md). It gives a complete repository: esbuild build with the host
 * modules external, a packager that writes the zip the registry expects, and a release workflow.
 *
 * What this script changes in the copy, and nothing else:
 *  - manifest.json: id, name, version 0.1.0, description, publisher, localized, entries; the
 *    starter's example node is removed from `contributes` (add your own as you write them).
 *  - package.json: name, version, description, license; the `narraleaf.locales` store listing.
 *  - src/: the starter files are replaced by an empty entry per declared target and a `plugin.ts`
 *    holding PLUGIN_ID, so the id is written in exactly one source file.
 *
 * It refuses to write into a directory that already has files in it.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const templateDir = path.resolve(here, "..", "assets", "template");

const argv = process.argv.slice(2);
function flag(name, fallback = undefined) {
    const at = argv.indexOf(`--${name}`);
    return at >= 0 && argv[at + 1] !== undefined ? argv[at + 1] : fallback;
}

function fail(message) {
    console.error(`scaffold: ${message}`);
    process.exit(1);
}

const id = flag("id");
const name = flag("name");
const dir = flag("dir");
if (!id || !name || !dir) {
    fail('usage: node scaffold.mjs --id <publisher.plugin-name> --name "<Display Name>" --dir <target> [--entries studio,runtime] ...');
}

// Studio's PLUGIN_ID_PATTERN (src/shared/utils/pluginManifest.ts): lowercase, at least two
// dot-separated segments, each starting with a letter or digit and made of [a-z0-9-].
if (!/^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/.test(id)) {
    fail(`"${id}" is not a valid plugin id. Use lowercase "publisher.plugin-name", e.g. "acme.dice-roller".`);
}

const entries = String(flag("entries", "studio,runtime"))
    .split(",")
    .map(entry => entry.trim())
    .filter(Boolean);
for (const entry of entries) {
    if (entry !== "studio" && entry !== "runtime") {
        fail(`unknown entry "${entry}". Entries are "studio" and/or "runtime".`);
    }
}
if (entries.length === 0) {
    fail("declare at least one entry (studio, runtime).");
}

const target = path.resolve(dir);
if (fs.existsSync(target) && fs.readdirSync(target).length > 0) {
    fail(`${target} is not empty. Pick a new directory.`);
}

const description = flag("description", "");
const publisher = flag("publisher", "");
const license = flag("license", "MIT");

fs.cpSync(templateDir, target, { recursive: true });
fs.rmSync(path.join(target, "SOURCE.md"), { force: true });

// ---- manifest.json -------------------------------------------------------------------------
const manifestPath = path.join(target, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
manifest.id = id;
manifest.name = name;
manifest.version = "0.1.0";
if (description) manifest.description = description; else delete manifest.description;
if (publisher) manifest.publisher = publisher; else delete manifest.publisher;

const localized = {};
for (const lang of ["zh", "ja"]) {
    const localName = flag(`${lang}-name`);
    const localDescription = flag(`${lang}-description`);
    if (localName || localDescription) {
        localized[lang] = {
            ...(localName ? { name: localName } : {}),
            ...(localDescription ? { description: localDescription } : {}),
        };
    }
}
if (Object.keys(localized).length > 0) manifest.localized = localized; else delete manifest.localized;

manifest.entries = {};
if (entries.includes("studio")) manifest.entries.studio = "main.js";
if (entries.includes("runtime")) manifest.entries.runtime = "runtime.js";
manifest.contributes = {};
manifest.permissions = [];

// Key order as Studio's own manifests write it.
const ordered = {};
for (const key of ["manifestVersion", "id", "name", "version", "description", "localized", "publisher", "icon", "entries", "contributes", "permissions"]) {
    if (manifest[key] !== undefined) ordered[key] = manifest[key];
}
fs.writeFileSync(manifestPath, JSON.stringify(ordered, null, 2) + "\n");

// ---- package.json --------------------------------------------------------------------------
const packagePath = path.join(target, "package.json");
const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));
pkg.name = id;
pkg.version = "0.1.0";
pkg.description = description || name;
pkg.license = license;
pkg.keywords = ["narraleaf", "narraleaf-studio-plugin"];
if (entries.includes("studio")) {
    // Studio's own icon set. The host does not provide it at load time, so it is bundled into the
    // entry (it is not in build.mjs's externals); listing it keeps the import from depending on
    // `narraleaf-studio`'s dependency being hoisted. Same major as the types package uses.
    pkg.devDependencies = { ...pkg.devDependencies, "lucide-react": "^0.546.0" };
}
if (pkg.devDependencies?.["narraleaf-studio"]) {
    // The API these references describe is Studio 2.0.0.
    pkg.devDependencies["narraleaf-studio"] = "^2.0.0";
}
if (pkg.narraleaf && typeof pkg.narraleaf === "object") {
    // The `narraleaf` block is read by the registry's `register.mjs --from-package`. Its locale
    // keys are BCP-47 tags (zh-CN), unlike the manifest's `localized`, which uses Studio's
    // interface codes (zh) and matches them exactly.
    const storeLocales = {};
    if (localized.zh) storeLocales["zh-CN"] = { ...localized.zh };
    if (localized.ja) storeLocales.ja = { ...localized.ja };
    pkg.narraleaf.locales = storeLocales;
    pkg.narraleaf.categories = ["other"];
    pkg.narraleaf.studioVersion = ">=2.0.0";
}
fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + "\n");

// ---- src/ ----------------------------------------------------------------------------------
const srcDir = path.join(target, "src");
fs.rmSync(srcDir, { recursive: true, force: true });
fs.mkdirSync(srcDir, { recursive: true });

fs.writeFileSync(path.join(srcDir, "plugin.ts"), `/**
 * The plugin id, written once. Every contributed id (blueprint node types, widget types, panel
 * ids, action ids, storage namespaces ...) starts with \`\${PLUGIN_ID}.\`.
 */
export const PLUGIN_ID = ${JSON.stringify(id)};
`);

if (entries.includes("studio")) {
    fs.writeFileSync(path.join(srcDir, "main.tsx"), `/**
 * Studio entry: runs in the editor's workspace window. Everything registered through
 * \`app.services\` is tracked by the host and reclaimed when the plugin is disabled or uninstalled.
 */

import { definePlugin } from "narraleaf-studio/plugin";

export default definePlugin({
    setup(app) {
        void app;
    },
});
`);
}

if (entries.includes("runtime")) {
    fs.writeFileSync(path.join(srcDir, "runtime.ts"), `/**
 * Runtime entry: runs inside the game (Dev Mode, Preview, the shipped build). No Studio services,
 * no unload lifecycle. Host capabilities are on \`app.game\`, gated by manifest
 * \`contributes.runtimeCapabilities\`.
 */

import { defineRuntimePlugin } from "narraleaf-studio/runtime";

export default defineRuntimePlugin({
    setup(app) {
        void app;
    },
});
`);
}

// The template README describes the starter; replace it with one about this plugin.
fs.writeFileSync(path.join(target, "README.md"), `# ${name}

${description || "A NarraLeaf Studio plugin."}

## Build

\`\`\`bash
corepack enable
yarn install
yarn typecheck
yarn build                 # dist/ is the installable plugin folder
node scripts/package.mjs   # .out/${id}-<version>.zip for a release
\`\`\`

## Install

In NarraLeaf Studio: **Launcher -> Plugins -> Install from folder**, then choose \`dist/\`
(or the folder inside the unzipped release).

## Release

Bump \`version\` in both \`manifest.json\` and \`package.json\`, commit, and push the tag
\`v<version>\`. The workflow in \`.github/workflows/release.yml\` publishes the zip.
`);

console.log(`Created ${id} in ${target}`);
console.log(`Entries: ${entries.join(", ")}`);
console.log("Next: cd into it, then `corepack enable && yarn install && yarn build`.");
