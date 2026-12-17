#!/usr/bin/env node
// Reads what a headless `/orbit:map auto` session printed and says how it ended.
//
// Why a program and not a few lines of shell in the workflow: the session's exit code doesn't say
// whether the map was updated, was already current, was left for the tech lead or failed, and a
// session can end "well" without the plugin or the Azure DevOps connector ever loading. All of
// that is in the session's own output (`--output-format stream-json`), one JSON event per line.
//
// Usage: node map-auto-report.mjs <file with the session's stream-json output>
// Prints the report (Markdown), and adds it to the job's summary when GITHUB_STEP_SUMMARY is set.
// Exit code: 0 the map is updated, current or left for the tech lead; 1 anything else.
import { readFileSync, appendFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The first line of the skill's last message is `orbit-map: <one of these>` (the `map` skill, step 8.5).
export const OUTCOMES = ["updated", "current", "left for the tech lead", "failed"];
const OUTCOME_LINE = new RegExp(`^\\s*orbit-map:\\s*(${OUTCOMES.join("|")})\\s*$`, "im");
const MAX_TEXT = 6000;

export function parseEvents(text) {
  const events = [];
  for (const line of text.split("\n")) {
    try {
      const event = JSON.parse(line);
      if (event && typeof event === "object") events.push(event);
    } catch {}
  }
  return events;
}

const failed = (reason, detail = "") => ({ outcome: "failed", exitCode: 1, reason, detail });

// What happened, from the session's events. `reason` is one line for a person; `detail` is the
// skill's own report, or what the session said when it broke.
export function verdict(events) {
  const init = events.find((e) => e.type === "system" && e.subtype === "init");
  const result = events.findLast((e) => e.type === "result");
  if (!init && !result) return failed("The session didn't start: Claude Code printed nothing it could read.");

  if (init && !(init.plugins || []).some((p) => p.name === "orbit")) {
    return failed("The orbit plugin didn't load, so there was no `/orbit:map` to run.");
  }
  if (!result) return failed("The session ended without a result (the job's time limit, or the runner stopped it).");

  const text = String(result.result ?? "").trim();
  if (result.is_error) {
    const why = result.subtype && result.subtype !== "success" ? ` (${result.subtype})` : "";
    return failed(`The session ended with an error${why}. If it says it isn't logged in, check the ANTHROPIC_API_KEY or CLAUDE_CODE_OAUTH_TOKEN secret.`, text);
  }
  const outcome = text.match(OUTCOME_LINE)?.[1].toLowerCase();
  if (outcome && outcome !== "failed") return { outcome, exitCode: 0, reason: "", detail: text };

  // It didn't work. A connector that never started explains it better than the skill's own words.
  const connector = (init?.mcp_servers || []).find((s) => /(^|:)azure-devops$/.test(s.name || ""));
  if (init && connector?.status !== "connected") {
    return failed(`The Azure DevOps connector didn't start (${connector ? `status: ${connector.status}` : "it isn't in the session"}), so the wiki couldn't be read.`, text);
  }
  if (!outcome) return failed("The session ended without saying what it did with the map: its last message has no `orbit-map:` line.", text);
  return failed("The skill couldn't update the map. If it says the wiki refused it, check the ORBIT_ADO_PAT secret: the token may have expired or lack the Wiki scope.", text);
}

const TITLES = {
  updated: "The map was updated",
  current: "The map was already current",
  "left for the tech lead": "Left for the tech lead",
  failed: "The map was not updated",
};

export function render(v, events) {
  const result = events.findLast((e) => e.type === "result");
  const lines = [`## orbit-map: ${TITLES[v.outcome]}`, ""];
  if (v.reason) lines.push(v.reason, "");
  if (v.detail) {
    const body = v.detail.replace(OUTCOME_LINE, "").trim();
    if (body) lines.push(body.length > MAX_TEXT ? `${body.slice(0, MAX_TEXT)}\n\n(cut: the rest is in the job's log)` : body, "");
  }
  const denied = [...new Set((result?.permission_denials || []).map((d) => d.tool_name).filter(Boolean))];
  if (denied.length) lines.push(`Tools the session asked for and the job doesn't allow: ${denied.join(", ")}.`, "");
  const spent = [];
  if (Number.isFinite(result?.num_turns)) spent.push(`${result.num_turns} turns`);
  if (Number.isFinite(result?.total_cost_usd)) spent.push(`$${result.total_cost_usd.toFixed(2)}`);
  if (spent.length) lines.push(`_${spent.join(", ")}._`, "");
  return lines.join("\n");
}

// The line GitHub shows on the run's page, next to the job. None when there is nothing to act on.
export function annotation(v) {
  const oneLine = (s) => s.replace(/\s+/g, " ").trim();
  if (v.outcome === "failed") return `::error::orbit-map: ${oneLine(v.reason)}`;
  if (v.outcome === "left for the tech lead") return "::warning::orbit-map left this change for the tech lead: run /orbit:map. The reason is in the job's summary.";
  return "";
}

function main() {
  const file = process.argv[2];
  let text = "";
  try {
    text = readFileSync(file, "utf8");
  } catch {}
  const events = parseEvents(text);
  const v = verdict(events);
  const report = render(v, events);
  process.stdout.write(report + "\n");
  const note = annotation(v);
  if (note) process.stdout.write(note + "\n");
  if (process.env.GITHUB_STEP_SUMMARY) {
    try {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + "\n");
    } catch {}
  }
  process.exit(v.exitCode);
}

// Run as a program, not imported. The two paths are compared after following links: a workspace
// reached through a linked folder would otherwise look like an import, and the job would pass
// without anyone reading the session.
function isMain() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}
if (isMain()) main();
