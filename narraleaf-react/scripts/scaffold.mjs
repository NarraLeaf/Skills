#!/usr/bin/env node
/**
 * Create a NarraLeaf React Vite starter from the bundled template.
 *
 *   node scaffold.mjs --dir <target> [--name "<Display Name>"] [--package-name <npm-name>]
 *
 * The generated project targets React 19, Motion 11 and narraleaf-react 1.5.x. It refuses to
 * overwrite a non-empty directory.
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

if (argv.includes("--help") || argv.includes("-h")) {
  console.log('usage: node scaffold.mjs --dir <target> [--name "<Display Name>"] [--package-name <npm-name>]');
  process.exit(0);
}

const dir = flag("dir");
if (!dir) {
  fail('usage: node scaffold.mjs --dir <target> [--name "<Display Name>"] [--package-name <npm-name>]');
}

const target = path.resolve(dir);
const displayName = flag("name", path.basename(target));
if (!displayName || !displayName.trim()) fail("--name cannot be empty.");

function toPackageName(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[._-]+|[._-]+$/g, "") || "narraleaf-react-app";
}

const packageName = flag("package-name", toPackageName(displayName));
if (!/^[a-z0-9][a-z0-9._-]*$/.test(packageName)) {
  fail(`"${packageName}" is not a valid package name. Use lowercase letters, digits, dots, underscores or hyphens.`);
}

if (fs.existsSync(target) && fs.readdirSync(target).length > 0) {
  fail(`${target} is not empty. Pick a new directory.`);
}

fs.cpSync(templateDir, target, { recursive: true });

const pkgPath = path.join(target, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.name = packageName;
pkg.description = `${displayName} - a NarraLeaf React story`;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

const htmlPath = path.join(target, "index.html");
const html = fs.readFileSync(htmlPath, "utf8");
fs.writeFileSync(
  htmlPath,
  html.replace("<title>NarraLeaf React Starter</title>", `<title>${escapeHtml(displayName)}</title>`),
);

const readmePath = path.join(target, "README.md");
const readme = fs.readFileSync(readmePath, "utf8");
fs.writeFileSync(readmePath, readme.replace("# NarraLeaf React Starter", `# ${displayName}`));

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

console.log(`Created ${displayName} in ${target}`);
console.log(`Package: ${packageName}`);
console.log("Next: cd into it, run `npm install`, then `npm run dev`.");
