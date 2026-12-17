import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, copyFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { OUTCOMES, parseEvents, verdict, render, annotation } from "./map-auto-report.mjs";

const SELF = join(dirname(fileURLToPath(import.meta.url)), "map-auto-report.mjs");

// The events as Claude Code 2.1.346 prints them with `--output-format stream-json --verbose`
// (seen in a headless session with this plugin loaded from a folder): only the keys read here.
const init = (over = {}) => ({
  type: "system",
  subtype: "init",
  plugins: [{ name: "orbit", path: "/w/orbit/plugins/orbit", source: "orbit@inline", version: "3.9.0" }],
  mcp_servers: [{ name: "plugin:orbit:azure-devops", status: "connected", source: "plugin" }],
  ...over,
});
const result = (text, over = {}) => ({ type: "result", subtype: "success", is_error: false, result: text, num_turns: 41, total_cost_usd: 0.3721, permission_denials: [], ...over });
const session = (text, over) => [init(), { type: "assistant", message: { content: [] } }, result(text, over)];

test("parseEvents keeps the JSON lines and skips whatever else the session printed", () => {
  const events = parseEvents(`${JSON.stringify(init())}\nnot json\n\n42\n${JSON.stringify(result("x"))}\n`);
  assert.deepEqual(events.map((e) => e.type), ["system", "result"]);
});

test("an updated map, a current one and one left for the tech lead all pass the job", () => {
  for (const outcome of ["updated", "current", "left for the tech lead"]) {
    const v = verdict(session(`orbit-map: ${outcome}\n\nDe \`abc1234\` a \`def5678\`.`));
    assert.equal(v.outcome, outcome);
    assert.equal(v.exitCode, 0, outcome);
  }
});

test("the outcome line is read whatever its case, and only when it is a line of its own", () => {
  assert.equal(verdict(session("Listo.\n  Orbit-Map: Updated  \nCambios: ...")).outcome, "updated");
  const inSentence = verdict(session("I would say orbit-map: updated if I had written anything."));
  assert.equal(inSentence.outcome, "failed");
  assert.match(inSentence.reason, /no `orbit-map:` line/);
});

test("the skill saying it failed fails the job, with its own words and a hint about the token", () => {
  const v = verdict(session("orbit-map: failed\n\nLa wiki respondió 401 al leer /Referencia."));
  assert.equal(v.exitCode, 1);
  assert.match(v.reason, /ORBIT_ADO_PAT/);
  assert.match(v.detail, /401/);
});

test("a session that ends in an error fails the job, and points at the Anthropic secret", () => {
  // What a runner without a valid key prints: one turn, no cost, the text below.
  const v = verdict(session("Not logged in · Please run /login", { is_error: true, num_turns: 1, total_cost_usd: 0 }));
  assert.equal(v.exitCode, 1);
  assert.match(v.reason, /ANTHROPIC_API_KEY or CLAUDE_CODE_OAUTH_TOKEN/);
  assert.match(v.detail, /Not logged in/);
  assert.match(verdict(session("…", { is_error: true, subtype: "error_max_turns" })).reason, /error_max_turns/);
});

test("without the plugin there was no skill to run, whatever the session answered", () => {
  const v = verdict([init({ plugins: [{ name: "cc-plugin-verbs", path: "builtin" }] }), result("orbit-map: updated")]);
  assert.equal(v.exitCode, 1);
  assert.match(v.reason, /plugin didn't load/);
});

test("a failure with the connector down is explained by the connector, not by the skill's words", () => {
  for (const mcp_servers of [[{ name: "plugin:orbit:azure-devops", status: "failed", source: "plugin" }], []]) {
    const v = verdict([init({ mcp_servers }), result("orbit-map: failed\n\nNo encontré las herramientas de la wiki.")]);
    assert.equal(v.exitCode, 1);
    assert.match(v.reason, /connector didn't start/);
  }
});

test("a connector that was still starting when the session began doesn't undo a map that was updated", () => {
  const v = verdict([init({ mcp_servers: [{ name: "plugin:orbit:azure-devops", status: "pending", source: "plugin" }] }), result("orbit-map: updated\n\nUna capacidad nueva.")]);
  assert.equal(v.exitCode, 0);
});

test("the connector is found under the name the repo's own .mcp.json gives it too", () => {
  const v = verdict([init({ mcp_servers: [{ name: "azure-devops", status: "connected", source: "project" }] }), result("orbit-map: failed\n\nLa página no se pudo escribir.")]);
  assert.doesNotMatch(v.reason, /connector/);
});

test("a session with no result, or with nothing at all, fails the job", () => {
  assert.match(verdict([init()]).reason, /without a result/);
  assert.match(verdict([]).reason, /didn't start/);
  assert.equal(verdict([]).exitCode, 1);
});

test("the report has the skill's summary without its outcome line, the turns and the cost", () => {
  const events = session("orbit-map: updated\n\nDe `abc1234` a `def5678`.\n- Capacidades: «Exportar a CSV», nueva.");
  const md = render(verdict(events), events);
  assert.match(md, /^## orbit-map: The map was updated$/m);
  assert.match(md, /«Exportar a CSV», nueva/);
  assert.doesNotMatch(md, /^orbit-map: updated$/m);
  assert.match(md, /_41 turns, \$0\.37\._/);
});

test("the report names the tools the job refused, once each", () => {
  const events = session("orbit-map: current", { permission_denials: [{ tool_name: "Bash" }, { tool_name: "Bash" }, { tool_name: "Write" }] });
  assert.match(render(verdict(events), events), /doesn't allow: Bash, Write\./);
});

test("a very long summary is cut in the report", () => {
  const events = session(`orbit-map: updated\n\n${"x".repeat(9000)}`);
  const md = render(verdict(events), events);
  assert.ok(md.length < 7000);
  assert.match(md, /\(cut: the rest is in the job's log\)/);
});

test("the run's page gets an error for a failure, a warning for what waits for the tech lead, and nothing otherwise", () => {
  assert.match(annotation(verdict(session("orbit-map: failed\n\nx"))), /^::error::orbit-map: /);
  assert.match(annotation(verdict(session("orbit-map: left for the tech lead\n\nUn área nueva."))), /^::warning::.*\/orbit:map/);
  assert.equal(annotation(verdict(session("orbit-map: updated"))), "");
  assert.equal(annotation(verdict(session("orbit-map: current"))), "");
  assert.doesNotMatch(annotation(verdict([])), /\n/);
});

test("the program prints the report, adds it to the job's summary and exits with the verdict", () => {
  const dir = mkdtempSync(join(tmpdir(), "map-report-"));
  const run = (events) => {
    const file = join(dir, "session.jsonl");
    const summary = join(dir, `summary-${Math.random().toString(36).slice(2)}.md`);
    writeFileSync(file, events.map((e) => JSON.stringify(e)).join("\n"));
    const r = spawnSync(process.execPath, [SELF, file], { encoding: "utf8", env: { PATH: process.env.PATH, GITHUB_STEP_SUMMARY: summary } });
    return { code: r.status, out: r.stdout, summary: readFileSync(summary, "utf8") };
  };
  const ok = run(session("orbit-map: updated\n\nUna capacidad nueva."));
  assert.equal(ok.code, 0);
  assert.match(ok.summary, /The map was updated/);
  assert.doesNotMatch(ok.out, /::(error|warning)::/);

  const bad = run(session("orbit-map: failed\n\nLa wiki respondió 401."));
  assert.equal(bad.code, 1);
  assert.match(bad.out, /^::error::orbit-map: /m);
  assert.match(bad.summary, /401/);
});

test("a file that isn't there is a session that didn't start, not a crash", () => {
  const r = spawnSync(process.execPath, [SELF, join(tmpdir(), "no-such-orbit-map-session.jsonl")], { encoding: "utf8", env: { PATH: process.env.PATH } });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /didn't start/);
});

test("run through a linked folder it still reads the session: a failed map can't pass in silence", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "map-report-link-"));
  mkdirSync(join(dir, "real"));
  copyFileSync(SELF, join(dir, "real", "map-auto-report.mjs"));
  try {
    symlinkSync(join(dir, "real"), join(dir, "linked"), "dir");
  } catch {
    return t.skip("this machine doesn't allow links");
  }
  const file = join(dir, "session.jsonl");
  writeFileSync(file, session("orbit-map: failed\n\nLa wiki respondió 401.").map((e) => JSON.stringify(e)).join("\n"));
  const r = spawnSync(process.execPath, [join(dir, "linked", "map-auto-report.mjs"), file], { encoding: "utf8", env: { PATH: process.env.PATH } });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /The map was not updated/);
});

test("the four outcomes are the ones the map skill is told to end with", () => {
  const skill = readFileSync(join(dirname(SELF), "..", "skills", "map", "SKILL.md"), "utf8");
  for (const outcome of OUTCOMES) assert.ok(skill.includes(`\`orbit-map: ${outcome}\``), outcome);
});
