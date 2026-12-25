#!/usr/bin/env node
/**
 * Read the Tailwind classes an installed NarraLeaf Studio defines, so check-plugin.mjs can tell
 * which classes a plugin may use. Read-only: it opens Studio's app.asar and writes two text files.
 *
 *   node extract-studio-classes.mjs [--asar <path/to/app.asar>] [--out <dir>]
 *
 * Without --asar it looks in the usual install locations:
 *   macOS    /Applications/NarraLeaf Studio.app/Contents/Resources/app.asar
 *   Windows  %LOCALAPPDATA%\Programs\NarraLeaf Studio\resources\app.asar  (and Program Files)
 *   Linux    /opt/NarraLeaf Studio/resources/app.asar
 * Without --out it overwrites ../assets/studio-classes.
 *
 * workspace.txt  classes of the workspace window: what panels, editor tabs and dialogs can use;
 *                built-in widget inspectors and the widget canvas also use this stylesheet.
 * runtime.txt    classes of the game's stylesheet: what overlays, inline text effects and built-in
 *                widget renderers can use in Dev Mode, Preview and the shipped game.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = name => {
    const at = argv.indexOf(`--${name}`);
    return at >= 0 ? argv[at + 1] : undefined;
};

const candidates = [
    flag("asar"),
    "/Applications/NarraLeaf Studio.app/Contents/Resources/app.asar",
    path.join(os.homedir(), "Applications/NarraLeaf Studio.app/Contents/Resources/app.asar"),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs", "NarraLeaf Studio", "resources", "app.asar"),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs", "narraleaf-studio", "resources", "app.asar"),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, "NarraLeaf Studio", "resources", "app.asar"),
    "/opt/NarraLeaf Studio/resources/app.asar",
    "/opt/narraleaf-studio/resources/app.asar",
].filter(Boolean);
const asarPath = candidates.find(candidate => fs.existsSync(candidate));
if (!asarPath) {
    console.error("Could not find NarraLeaf Studio's app.asar. Pass it with --asar <path>.");
    process.exit(1);
}
const outDir = path.resolve(flag("out") ?? path.join(here, "..", "assets", "studio-classes"));

// An asar is a Chromium pickle: [4: pickle size][4: header size][4: ...][4: json size][json], then
// the file bytes at offsets relative to the end of the header.
const fd = fs.openSync(asarPath, "r");
const head = Buffer.alloc(16);
fs.readSync(fd, head, 0, 16, 0);
const headerSize = head.readUInt32LE(4);
const jsonSize = head.readUInt32LE(12);
const json = Buffer.alloc(jsonSize);
fs.readSync(fd, json, 0, jsonSize, 16);
const header = JSON.parse(json.toString("utf8"));
const base = 8 + headerSize;

function readFile(filePath) {
    let node = header;
    for (const part of filePath.split("/")) {
        node = node?.files?.[part];
    }
    if (!node || node.files || node.unpacked) return null;
    const buffer = Buffer.alloc(node.size);
    fs.readSync(fd, buffer, 0, node.size, base + Number(node.offset));
    return buffer.toString("utf8");
}

function classesOf(css) {
    const selectors = css.replace(/\{[^{}]*\}/g, "{}");
    const found = new Set();
    for (const match of selectors.matchAll(/\.((?:\\[0-9a-fA-F]{1,6}\s?|\\.|[A-Za-z0-9_-])+)/g)) {
        if (/^\d/.test(match[1])) continue;
        found.add(match[1]
            .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
            .replace(/\\(.)/g, "$1"));
    }
    return [...found].sort();
}

const sources = {
    "workspace.txt": "dist/windows/workspace/index.css",
    "runtime.txt": "dist/runtime/renderer.css",
};
fs.mkdirSync(outDir, { recursive: true });
for (const [outName, inner] of Object.entries(sources)) {
    const css = readFile(inner);
    if (css === null) {
        console.error(`${inner} is not in ${asarPath}; this Studio build lays its files out differently.`);
        process.exit(1);
    }
    const classes = classesOf(css);
    fs.writeFileSync(path.join(outDir, outName), classes.join("\n") + "\n");
    console.log(`${classes.length} classes -> ${path.join(outDir, outName)}`);
}
console.log(`from ${asarPath}`);
