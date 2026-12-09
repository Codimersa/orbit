import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN = join(HERE, "..");

// The DESIGN.md format requires these sections, in this order, when present.
const SECTIONS = ["Overview", "Colors", "Typography", "Layout", "Elevation & Depth", "Shapes",
  "Motion & Micro-interaction", "Voice & Content Strategy", "Components", "Do's and Don'ts"];

test("the DESIGN.md skeleton has every section of the format, in order", () => {
  const md = readFileSync(join(HERE, "DESIGN.md"), "utf8");
  const headings = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  assert.deepEqual(headings, SECTIONS);
});

test("the DESIGN.md skeleton starts with front matter for version alpha and leaves every value to decide", () => {
  const md = readFileSync(join(HERE, "DESIGN.md"), "utf8");
  const front = md.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(front, "front matter");
  assert.match(front[1], /^version: alpha$/m);
  for (const key of ["colors:", "typography:", "rounded:", "spacing:", "components:"]) assert.match(front[1], new RegExp(`^${key}$`, "m"));
  // An undecided color must stay "TODO" so the official lint fails until the team defines it.
  assert.ok(/^  primary: "TODO"/m.test(front[1]));
});

test("ub-mode is vendored with its license and Orbit's precedences", () => {
  const dir = join(PLUGIN, "skills", "ub-mode");
  assert.ok(existsSync(join(dir, "LICENSE")));
  assert.match(readFileSync(join(dir, "LICENSE"), "utf8"), /MIT License[\s\S]*Robert C\. Martin/);
  const skill = readFileSync(join(dir, "SKILL.md"), "utf8");
  assert.match(skill, /^---\nname: ub-mode\n/);
  assert.match(skill, /github\.com\/unclebob\/ub-mode at commit [0-9a-f]{40}/);
  assert.match(skill, /## In Orbit[\s\S]*Push to the main line at the end[\s\S]*pull request/);
  // The upstream body follows, unchanged, after Orbit's section.
  assert.ok(skill.indexOf("## In Orbit") < skill.indexOf("\n# ub-mode\n"));
  assert.match(skill, /# First Make it Work[\s\S]*# Then Make it Right[\s\S]*# Practice/);
});

test("take-task loads ub-mode and reads the design system", () => {
  const skill = readFileSync(join(PLUGIN, "skills", "take-task", "SKILL.md"), "utf8");
  assert.match(skill, /Invoke this plugin's `ub-mode` skill/);
  assert.match(skill, /`design` path in `\.claude\/orbit\.json`, default `DESIGN\.md`/);
});

test("create-epic uploads the approved screens with the plugin's program, and the program exists", () => {
  const skill = readFileSync(join(PLUGIN, "skills", "create-epic", "SKILL.md"), "utf8");
  assert.match(skill, /node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/wiki-attach\.mjs" --epic/);
  assert.match(skill, /## Pantallas/);
  assert.ok(existsSync(join(PLUGIN, "scripts", "wiki-attach.mjs")));
});

test("context and take-task say where the design files are in the local copy", () => {
  for (const name of ["context", "take-task"]) {
    assert.match(readFileSync(join(PLUGIN, "skills", name, "SKILL.md"), "utf8"), /\.orbit\/wiki\/\.attachments\//, name);
  }
});

test("setup declares the Postgres skills for a repo that uses PostgreSQL, at the commit the CLI pins", async () => {
  const { POSTGRES_SKILLS } = await import("../../../cli/codimersa-ia.mjs");
  const skill = readFileSync(join(PLUGIN, "skills", "setup", "SKILL.md"), "utf8");
  assert.match(skill, /`database`/);
  assert.ok(skill.includes(`"repo": "${POSTGRES_SKILLS.repo}"`), "the marketplace repo");
  assert.ok(skill.includes(`"ref": "${POSTGRES_SKILLS.ref}"`), "the same commit as the CLI");
  assert.ok(skill.includes(`"${POSTGRES_SKILLS.plugin}": true`), "the plugin's install id");
});

test("create-epic and take-task use the Postgres skill only when the repo's config says postgres", () => {
  for (const name of ["create-epic", "take-task"]) {
    const skill = readFileSync(join(PLUGIN, "skills", name, "SKILL.md"), "utf8");
    assert.match(skill, /`database` is `postgres`/, name);
    assert.match(skill, /`postgres-best-practices`/, name);
  }
});

test("setup declares Orbit's marketplace with auto-update on, as the CLI writes it", async () => {
  const { mergeSettings } = await import("../../../cli/codimersa-ia.mjs");
  const skill = readFileSync(join(PLUGIN, "skills", "setup", "SKILL.md"), "utf8");
  const block = skill.slice(skill.indexOf("## 4. Declare the repo's plugins")).match(/```json\n([\s\S]*?)```/)[1];
  assert.deepEqual(JSON.parse(block).extraKnownMarketplaces.codimersa, mergeSettings(null, "superpowers").extraKnownMarketplaces.codimersa);
  assert.equal(JSON.parse(block).extraKnownMarketplaces.codimersa.autoUpdate, true);
});

test("the README and setup say how to update Orbit by hand: the marketplace first, then the plugin", () => {
  for (const file of [join(PLUGIN, "..", "..", "README.md"), join(PLUGIN, "skills", "setup", "SKILL.md")]) {
    const text = readFileSync(file, "utf8");
    const first = text.indexOf("claude plugin marketplace update codimersa");
    const then = text.indexOf("claude plugin update orbit@codimersa");
    assert.ok(first !== -1 && then > first, file);
  }
});
