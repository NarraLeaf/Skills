#!/usr/bin/env node
/**
 * Dependency-free sanity checks for a NarraLeaf React project.
 *
 *   node check-project.mjs [project-dir]
 *
 * This is a helper beside TypeScript and the browser test, not a replacement for either. It
 * catches the mistakes that repeatedly break generated projects: unsupported React/Motion
 * versions, missing client boundaries in Next.js, removed GameConfig fields and missing Player
 * wiring.
 */

import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log("usage: node check-project.mjs [project-dir]");
  process.exit(0);
}

const root = path.resolve(args[0] ?? ".");
const errors = [];
const warnings = [];

function error(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (cause) {
    error(`Cannot read ${path.relative(root, file)}: ${cause instanceof Error ? cause.message : String(cause)}`);
    return null;
  }
}

const packagePath = path.join(root, "package.json");
if (!fs.existsSync(packagePath)) {
  console.error(`check-project: ${root} has no package.json.`);
  process.exit(1);
}

const pkg = readJson(packagePath) ?? {};
const allDeps = {
  ...(pkg.dependencies ?? {}),
  ...(pkg.devDependencies ?? {}),
  ...(pkg.peerDependencies ?? {}),
};
const isNext = Boolean(allDeps.next);

function declaredMajor(range) {
  if (typeof range !== "string") return null;
  const match = range.match(/(\d+)(?:\.(\d+))?/);
  return match ? Number(match[1]) : null;
}

function checkDependency(name, accept) {
  if (!(name in allDeps)) {
    error(`Missing dependency "${name}" in package.json.`);
    return;
  }
  const major = declaredMajor(allDeps[name]);
  if (major === null) {
    warn(`Could not parse the ${name} version range "${allDeps[name]}".`);
    return;
  }
  const problem = accept(major);
  if (problem) error(problem);
}

if (!("narraleaf-react" in allDeps)) {
  error('Missing dependency "narraleaf-react". Install it with `npm install narraleaf-react motion@11`.');
}
checkDependency("react", (major) => (major >= 19 ? null : `react must be 19 or newer; package.json declares "${allDeps.react}".`));
checkDependency("react-dom", (major) => (major >= 19 ? null : `react-dom must be 19 or newer; package.json declares "${allDeps["react-dom"]}".`));
checkDependency("motion", (major) => (major === 11 ? null : `motion must be 11.x (narraleaf-react 1.5.1 peers with >=11 <12); package.json declares "${allDeps.motion}".`));

const installedReactPath = path.join(root, "node_modules", "narraleaf-react", "package.json");
if (fs.existsSync(installedReactPath)) {
  const installed = readJson(installedReactPath);
  if (installed?.version && /^0\./.test(installed.version)) {
    warn(`node_modules has narraleaf-react ${installed.version}; 1.5.1 is the current documented API. Upgrade before following this skill.`);
  }
}

const scripts = pkg.scripts ?? {};
if (!scripts.typecheck && !scripts.check && !scripts.build) {
  warn("package.json has no typecheck/build script; add `tsc --noEmit` or the project's equivalent.");
}
if (!scripts.build) {
  warn("package.json has no build script; run the production build before shipping.");
}

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".mts"]);
const SKIP_DIRS = new Set(["node_modules", "dist", "build", ".next", ".git", "coverage", ".turbo", ".vite"]);

function walk(dir) {
  const files = [];
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      files.push(...walk(path.join(dir, entry.name)));
    } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(path.join(dir, entry.name));
    }
  }
  return files;
}

const sourceFiles = walk(root);
const CLIENT_DIRECTIVE = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*["']use client["'];?/;
const REMOVED_FIELDS = [
  ["defaultTextColor", "GameConfig no longer owns default text colors; set defaults on Texts instead."],
  ["defaultMenuChoiceColor", "GameConfig no longer owns default menu colors; set defaults on Item/GameMenu instead."],
  ["defaultNametagColor", "GameConfig no longer owns default nametag colors; set defaults on Nametag instead."],
];

let usesGameProviders = false;
let usesPlayer = false;
let callsNewGame = false;

function usesRemovedSoundSync(text) {
  if (/\bSound\.sync\b/.test(text)) return true;
  for (const match of text.matchAll(/\b(?:Sound\.(?:sound|bgm|voice)|new\s+Sound)\s*\(/g)) {
    const open = match.index + match[0].lastIndexOf("(");
    let depth = 0;
    let end = text.length;
    for (let i = open; i < text.length; i += 1) {
      if (text[i] === "(") depth += 1;
      else if (text[i] === ")") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (/\bsync\s*:/.test(text.slice(open, end))) return true;
  }
  return false;
}

const records = new Map();
for (const file of sourceFiles) {
  const rel = path.relative(root, file);
  const text = fs.readFileSync(file, "utf8");
  const importsNarraleaf = /from\s+["']narraleaf-react(?:\/[^"']*)?["']|import\s*\(\s*["']narraleaf-react(?:\/[^"']*)?["']\s*\)|require\s*\(\s*["']narraleaf-react(?:\/[^"']*)?["']\s*\)/.test(text);
  const usesPlayerApi = importsNarraleaf && /\b(GameProviders|Player)\b/.test(text);
  const usesPlayerHook = importsNarraleaf && /\buse(?:Game|LiveGame|Preference|Dialog|Avatar|KeyBinding|Router|Pathname|Params|QueryParams|VoiceState|Nvl|NvlDialogs)\b/.test(text);
  records.set(file, {
    file,
    rel,
    text,
    importsNarraleaf,
    usesPlayerApi,
    usesPlayerHook,
    isClientModule: CLIENT_DIRECTIVE.test(text),
  });

  if (usesPlayerApi || usesPlayerHook) {
    if (/\bGameProviders\b/.test(text)) usesGameProviders = true;
    if (/\bPlayer\b/.test(text)) usesPlayer = true;
    if (/\bnewGame\s*\(/.test(text)) callsNewGame = true;
  }
  if (importsNarraleaf && /\bnewGame\s*\(/.test(text)) callsNewGame = true;

  for (const [field, explanation] of REMOVED_FIELDS) {
    if (new RegExp(`\\b${field}\\b`).test(text)) error(`${rel} uses removed option "${field}". ${explanation}`);
  }
  if (usesRemovedSoundSync(text)) {
    error(`${rel} uses the removed Sound sync option. Use sound.play(0, { waitForEnd: true }) when playback must block.`);
  }
}

function resolveLocalImport(fromFile, specifier) {
  const extensions = [...SOURCE_EXTENSIONS];
  const candidates = [];
  if (specifier.startsWith(".")) {
    candidates.push(path.resolve(path.dirname(fromFile), specifier));
  } else if (specifier.startsWith("@/")) {
    const rest = specifier.slice(2);
    candidates.push(path.join(root, "src", rest), path.join(root, rest));
  } else {
    return null;
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    for (const ext of extensions) {
      if (fs.existsSync(candidate + ext)) return candidate + ext;
    }
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      for (const ext of extensions) {
        const indexFile = path.join(candidate, `index${ext}`);
        if (fs.existsSync(indexFile)) return indexFile;
      }
    }
  }
  return null;
}

const edges = new Map();
for (const record of records.values()) {
  const deps = new Set();
  for (const match of record.text.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)["']([^"']+)["']/g)) {
    const resolved = resolveLocalImport(record.file, match[1]);
    if (resolved && records.has(resolved)) deps.add(resolved);
  }
  edges.set(record.file, [...deps]);
}

const reachableFromClient = new Set();
const stack = [...records.values()].filter((record) => record.isClientModule).map((record) => record.file);
while (stack.length > 0) {
  const file = stack.pop();
  if (reachableFromClient.has(file)) continue;
  reachableFromClient.add(file);
  for (const dependency of edges.get(file) ?? []) stack.push(dependency);
}

if (isNext) {
  const outsideClient = [...records.values()].filter(
    (record) => record.importsNarraleaf && !reachableFromClient.has(record.file),
  );
  if (outsideClient.length > 0) {
    error(
      'Next.js modules import narraleaf-react outside a top-level "use client" boundary: '
      + `${outsideClient.map((record) => record.rel).join(", ")}. `
      + "Move GameProviders, Player and player hooks behind a Client Component.",
    );
  }
}

if (!usesGameProviders) error("No GameProviders usage was found in source files.");
if (!usesPlayer) error("No Player usage was found in source files.");
if (!callsNewGame) {
  warn("No newGame() call was found. Start the story in Player.onReady unless the host deliberately waits for a menu.");
}

const cwdLabel = path.relative(process.cwd(), root) || ".";
console.log(`Checked ${sourceFiles.length} source file(s) in ${cwdLabel}.`);
for (const message of warnings) console.log(`warn  ${message}`);
for (const message of errors) console.log(`error ${message}`);

if (errors.length > 0) {
  console.log(`\n${errors.length} error(s), ${warnings.length} warning(s).`);
  process.exit(1);
}
console.log(`\nOK: ${warnings.length} warning(s), 0 errors.`);
