#!/usr/bin/env node
// orbit guard. Only active in repos that have .claude/orbit.json.
//
// PreToolUse blocks the agent from:
//   1. moving a story (any work item that isn't a Task) to the configured `ready` or `closed`
//      state: only the PO does that. `closed` is always blocked (the PO closes in Boards).
//      `ready` is allowed on the PO's own machine, where `/orbit:setup` saved the role `po`
//      in ~/.claude/orbit.user.json: that is how `/orbit:assign` releases a story;
//   2. writing closing keywords before AB#<id> in a commit or pull request
//      (the Azure Boards GitHub app would try to close the story).
//
//   5. moving a story to `inProgress` when the board last showed it in `draft` or `closed`, or
//      creating one there: a story is taken only after the PO approved it. This holds for every role;
//   6. writing work items from the terminal (the REST API, `az boards`): those calls go around
//      every check here. Only what the command line shows can be seen: a script in a file can't.
//
// Tasks are the dev's to close, and a Task state can share its name with a story state
// ("Done"). The update call doesn't say the item's type, so PostToolUse remembers the type
// of every work item the agent reads or creates, and PreToolUse looks it up. An item whose
// type isn't known yet is treated as a story: read it first. The state the board showed is
// remembered the same way, for rule 5.
//
// It also checks two things a prompt can't guarantee:
//   3. after a state change, that the board kept the state that was asked for (PostToolUse);
//   4. if the repo sets `testCommand`, that it passed on the current code before `gh pr create`.
//      PostToolUse records the working tree's hash when the command succeeds; PreToolUse
//      compares it. Any change to a file after the tests means running them again.
//
// Exit code 2 blocks the tool call and shows stderr to the agent. Any error here allows the call.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync, statSync, utimesSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { tmpdir, homedir } from "node:os";
import { createHash } from "node:crypto";

const allow = () => process.exit(0);
const block = (msg) => {
  process.stderr.write(`orbit guard: ${msg}\n`);
  process.exit(2);
};

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  allow();
}

const tool = input.tool_name || "";
const args = input.tool_input || {};

// The plugin was called ai-flow, then orbita (2.x): a repo or a machine set up then keeps working with
// its old file names until `/orbit:setup` renames them. The new name wins when both exist.
const CONFIG_NAMES = ["orbit.json", "orbita.json", "ai-flow.json"];
const USER_NAMES = ["orbit.user.json", "orbita.user.json", "ai-flow.user.json"];
const firstExisting = (folder, names) => names.map((n) => join(folder, n)).find((f) => existsSync(f));

// The repo is the nearest folder with .claude/orbit.json, looking up from where the call
// runs. The session's project folder comes last: a session opened in a parent folder (or a
// command that starts with `cd <repo> &&`) still works on a repo that has the flow.
const findRepo = (start) => {
  if (typeof start !== "string" || !start) return null;
  let d = resolve(start);
  for (;;) {
    if (firstExisting(join(d, ".claude"), CONFIG_NAMES)) return d;
    const up = dirname(d);
    if (up === d) return null;
    d = up;
  }
};
const cwd = input.cwd || process.cwd();
const starts = [];
if (tool === "Bash") {
  const cd = String(args.command || "").match(/^\s*cd\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))\s*(?:&&|;)/);
  const target = cd && (cd[1] ?? cd[2] ?? cd[3]);
  if (target) starts.push(resolve(cwd, target.replace(/^~(?=\/|$)/, homedir())));
}
starts.push(cwd, process.env.CLAUDE_PROJECT_DIR);
let dir = null;
for (const s of starts) if ((dir = findRepo(s))) break;
let config;
try {
  config = JSON.parse(readFileSync(firstExisting(join(dir, ".claude"), CONFIG_NAMES), "utf8"));
} catch {
  allow(); // not an orbit repo
}

const taskType = String(config.workItemTypes?.task || "Task").toLowerCase();

// --- work item type cache (per project, in the temp dir) ---
const cacheDir = join(process.env.ORBIT_GUARD_CACHE || tmpdir(), "orbit-guard");
const keyOf = (folder) => createHash("sha1").update(folder).digest("hex").slice(0, 16);
const cacheFile = join(cacheDir, keyOf(dir) + ".json");
const readCache = () => {
  try {
    return JSON.parse(readFileSync(cacheFile, "utf8"));
  } catch {
    return {};
  }
};
// One file holds both: "<id>" is the item's type, "state:<id>" the state the board last showed.
const stateKey = (id) => `state:${id}`;
const remember = (pairs) => {
  if (pairs.length === 0) return;
  const cache = readCache();
  for (const [id, type, state] of pairs) {
    if (type) cache[String(id)] = type;
    if (state) cache[stateKey(id)] = state;
  }
  try {
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cacheFile, JSON.stringify(cache));
  } catch {}
};

// Every value a call writes to System.State, whatever the shape:
// {path: "/fields/System.State", value}, {name: "System.State", value}, {"System.State": value}
const statesWritten = (root) => {
  const found = [];
  const isStateRef = (v) => typeof v === "string" && /(^|\/)System\.State$/i.test(v);
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    for (const [k, v] of Object.entries(node)) {
      if (isStateRef(k) && typeof v === "string") found.push(v);
    }
    if (Object.values(node).some(isStateRef) && typeof node.value === "string") found.push(node.value);
    Object.values(node).forEach(walk);
  };
  walk(root);
  return found;
};

// --- test receipt: the working tree's hash when `testCommand` last passed ---
const testCommand = typeof config.testCommand === "string" ? config.testCommand.trim().replace(/\s+/g, " ") : "";
// The code a pass speaks for is the git working tree the command runs in. That is `dir`, except in a
// worktree whose branch doesn't carry the config: the search above then finds the main checkout's
// (Claude Code puts worktrees inside the repo, in .claude/worktrees/), and the main checkout's files
// say nothing about the worktree's. Asked only when a test run or a pull request needs it.
const topOf = (folder) => {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
};
let codeDirFound;
const codeDir = () => {
  if (codeDirFound === undefined) {
    const here = topOf(starts[0]);
    codeDirFound = here && here !== topOf(dir) ? here : dir;
  }
  return codeDirFound;
};
const receiptFile = () => join(cacheDir, keyOf(codeDir()) + ".tests.json");
const git = (args, env) =>
  execFileSync("git", args, { cwd: codeDir(), env: { ...process.env, ...env }, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
// Hash of every tracked and untracked (not ignored) file as it is on disk, staged or not.
// Uses a throwaway index, so the dev's staging area isn't touched. null = not a git repo.
const treeHash = () => {
  const tmp = cacheFile.replace(/\.json$/, `.${process.pid}.idx`);
  try {
    mkdirSync(cacheDir, { recursive: true });
    const index = git(["rev-parse", "--path-format=absolute", "--git-path", "index"]);
    if (existsSync(index)) {
      // git reads a file's content only when its size and times don't settle whether it changed:
      // when the file is as new as the index. A copy made now is newer than every file, so a change
      // that keeps a file's size, made in the second git last saw it, would go unseen. Give the
      // copy the index's own time: read before copying and cut to the whole second, so the copy
      // is never taken for newer than the index it came from.
      const seen = Math.max(1, Math.floor(statSync(index).mtimeMs / 1000));
      copyFileSync(index, tmp);
      utimesSync(tmp, seen, seen);
    }
    git(["add", "-A"], { GIT_INDEX_FILE: tmp });
    return git(["write-tree"], { GIT_INDEX_FILE: tmp });
  } catch {
    return null;
  } finally {
    rmSync(tmp, { force: true });
  }
};
// The test command, run so that its exit code is the command's: no `;`, `|` or `||` to mask it.
// The whole command must be the test command: after an optional `cd <dir> &&`, and with an optional
// `2>&1`. A command that only mentions it (a commit message, an `echo`, a report written with `cat`)
// is not a test run, and extra arguments may run only part of the suite.
const runsTests = (cmd) => {
  if (testCommand === "") return false;
  const c = cmd
    .trim()
    .replace(/^cd\s+(?:"[^"]+"|'[^']+'|[^\s;&|]+)\s*&&\s*/, "")
    .replace(/\s+/g, " ");
  return c === testCommand || c === `${testCommand} 2>&1`;
};

// --- PostToolUse on Bash: the test command passed, remember for which code ---
if (input.hook_event_name === "PostToolUse" && tool === "Bash") {
  const r = input.tool_response;
  const code = r && typeof r === "object" ? r.exitCode ?? r.exit_code ?? r.returnCode ?? r.code : undefined;
  const failed = (r && typeof r === "object" && (r.interrupted === true || r.is_error === true)) || (typeof code === "number" && code !== 0);
  if (!failed && runsTests(String(args.command || ""))) {
    const tree = treeHash();
    if (tree) {
      try {
        writeFileSync(receiptFile(), JSON.stringify({ tree, at: new Date().toISOString() }));
      } catch {}
    }
  }
  allow();
}

// --- PostToolUseFailure on Bash: the test command failed, so an earlier pass no longer counts ---
if (input.hook_event_name === "PostToolUseFailure") {
  if (tool === "Bash" && testCommand && String(args.command || "").replace(/\s+/g, " ").includes(testCommand)) {
    rmSync(receiptFile(), { force: true });
  }
  allow();
}

// --- PostToolUse: remember the type of the work items just read or created ---
if (input.hook_event_name === "PostToolUse") {
  // The response is JSON, sometimes nested as an escaped string: flatten it to plain text. An escaped
  // line break or tab (the connector may indent its JSON) becomes a space, so it can't sit between two keys.
  const text = JSON.stringify(input.tool_response ?? "").replace(/\\+[nrt]/g, " ").replace(/\\+/g, "");
  const pairs = [];
  // Each work item starts at `"id": N, "rev": M` and carries, before the next item starts, its
  // System.WorkItemType and its System.State (either can be missing when the read asked for other fields).
  const typeOf = (part) => part.match(/"System\.WorkItemType"\s*:\s*"([^"]+)"/)?.[1];
  const stateOf = (part) => part.match(/"System\.State"\s*:\s*"([^"]+)"/)?.[1];
  const heads = [...text.matchAll(/"id"\s*:\s*(\d+)\s*,\s*"rev"\s*:\s*\d+/g)];
  heads.forEach((m, i) => {
    const part = text.slice(m.index, heads[i + 1]?.index ?? text.length);
    if (typeOf(part) || stateOf(part)) pairs.push([m[1], typeOf(part), stateOf(part)]);
  });
  if (pairs.length === 0) {
    // Fallback: one item, id from the request.
    const type = typeOf(text) || args.workItemType;
    const id = args.id ?? text.match(/"id"\s*:\s*(\d+)/)?.[1];
    if (type && id != null) pairs.push([id, type, args.id != null ? stateOf(text) : undefined]);
  }
  remember(pairs);

  // A single-item state change: the response is the item as the board left it.
  if (/wit_work_item_write$/.test(tool) && args.id != null) {
    const asked = statesWritten(args);
    const got = [...text.matchAll(/"System\.State"\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
    if (asked.length === 1 && got.length > 0 && !got.some((g) => g.toLowerCase() === asked[0].toLowerCase())) {
      block(`work item ${args.id} was asked to move to "${asked[0]}" but the board shows "${got[got.length - 1]}". Read it again (wit_work_item, action get) and tell the user: don't report this change as done.`);
    }
  }

  // --- what the agent gets back ---
  // The connector answers with each item as the REST API gives it. That cost is what pushes an agent
  // to write to the board some other way, so the agent gets less: after a write, the fields the flow
  // uses; after a read, the item without the API's own plumbing. Everything above read the original.
  // Left whole: a response that isn't a string or a list of text blocks (the two shapes Claude Code
  // documents for an MCP tool), and whatever ORBIT_GUARD_FULL_RESPONSES=1 asks to keep.
  const original = input.tool_response;
  const isBlocks = Array.isArray(original) && original.every((b) => b && typeof b === "object");
  if (process.env.ORBIT_GUARD_FULL_RESPONSES || !(typeof original === "string" || isBlocks)) allow();
  const answer = (value) =>
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", updatedMCPToolOutput: value } }));

  // A write: id, revision, type, state, assignee and parent of each item. Not when it shows a failure.
  const failure = /"code"\s*:\s*[45]\d\d|"(errorCode|typeKey|innerException)"\s*:/.test(text);
  if (/wit_work_item_write$/.test(tool) && text.length > 2000 && heads.length > 0 && !failure) {
    const items = heads.map((m, i) => {
      const part = text.slice(m.index, heads[i + 1]?.index ?? text.length);
      const who = part.match(/"System\.AssignedTo"\s*:\s*(?:"([^"]+)"|\{[^}]*?"uniqueName"\s*:\s*"([^"]+)")/);
      const parent = part.match(/"System\.Parent"\s*:\s*(\d+)/)?.[1];
      return {
        id: Number(m[1]),
        rev: Number(m[0].match(/(\d+)$/)[1]),
        type: typeOf(part),
        state: stateOf(part),
        assignedTo: who ? who[1] ?? who[2] : undefined,
        parent: parent ? Number(parent) : undefined,
      };
    });
    const short = JSON.stringify({ items, note: "orbit guard shortened this response. For any other field, read the item: wit_work_item, action get." });
    answer(typeof original === "string" ? short : [{ type: "text", text: short }]);
  }

  // A read: the same item, minus what only the API uses. Nothing the story says is taken out, and a
  // field this list doesn't name stays (a team's custom fields).
  if (/wit_work_item$/.test(tool)) {
    const noise = /^(System\.(AreaId|IterationId|NodeName|Watermark|PersonId|AuthorizedAs|AuthorizedDate|RevisedDate|(Area|Iteration)Level\d+)|WEF_.+)$/;
    const prune = (node) => {
      if (Array.isArray(node)) return node.map(prune);
      if (!node || typeof node !== "object") return node;
      // A person: seven keys, most of them links to an avatar. "Name <account>" is the form the board also accepts.
      if (typeof node.displayName === "string" && (typeof node.uniqueName === "string" || typeof node.descriptor === "string")) {
        return node.uniqueName ? `${node.displayName} <${node.uniqueName}>` : node.displayName;
      }
      // A link to another work item: its id is at the end of the URL. Any other link keeps its URL.
      if (typeof node.rel === "string" && typeof node.url === "string") {
        const id = node.url.match(/\/_apis\/wit\/workItems\/(\d+)$/i)?.[1];
        return {
          rel: node.rel,
          name: node.attributes?.name || undefined,
          ...(id ? { id: Number(id) } : { url: node.url }),
          comment: node.attributes?.comment || undefined,
        };
      }
      const kept = {};
      for (const [key, value] of Object.entries(node)) {
        if (key === "_links" || key === "commentVersionRef" || noise.test(key)) continue;
        if (key === "url" && typeof value === "string" && value.includes("/_apis/")) continue;
        kept[key] = prune(value);
      }
      return kept;
    };
    // Written back on one line: the indentation is characters too.
    const slim = (json) => {
      try {
        return JSON.stringify(prune(JSON.parse(json)));
      } catch {
        return json;
      }
    };
    const size = (value) => (typeof value === "string" ? value.length : value.reduce((n, b) => n + (typeof b.text === "string" ? b.text.length : 0), 0));
    const lighter = typeof original === "string" ? slim(original) : original.map((b) => (b.type === "text" && typeof b.text === "string" ? { ...b, text: slim(b.text) } : b));
    if (size(original) > 1000 && size(lighter) <= size(original) * 0.8) answer(lighter);
  }
  allow();
}

// Anything else that isn't PreToolUse (a failed tool call, for instance) is none of the guard's business.
if (input.hook_event_name && input.hook_event_name !== "PreToolUse") allow();

// --- PreToolUse: Bash ---
if (tool === "Bash") {
  const cmd = String(args.command || "");
  const writesToGit = /\bgit\s+(commit|merge|tag)\b|\bgh\s+pr\s+(create|edit|merge|comment)\b/.test(cmd);
  const closing = /\b(fix|fixes|fixed|close|closes|closed|resolve|resolves|resolved)[\s:]+AB#\d+/i;
  if (writesToGit && closing.test(cmd)) {
    block("remove the closing keyword before AB#<id> (write only `AB#<id>`). The merge must not close the story; only the PO closes it.");
  }
  // A work item written from the terminal skips the type, state and role checks below, and the
  // read-back after it. Reads are fine. A commit message or a PR body may mention the API.
  const restWrite = /_apis\/wit\/(workitems(?!batch)|\$batch)/i.test(cmd) && /\b(patch|post|delete)\b/i.test(cmd);
  const cliWrite =
    /\baz\s+boards\s+work-item\s+(update|create|delete|relation\s+(add|remove))\b/i.test(cmd) ||
    (/\baz\s+devops\s+invoke\b/i.test(cmd) && /--area\s+wit\b/i.test(cmd) && /--http-method\s+(patch|post|delete)\b/i.test(cmd));
  if (!writesToGit && (restWrite || cliWrite)) {
    block("write work items through the Azure DevOps connector (wit_work_item_write), not from the terminal: the flow's checks only see the connector. For many Tasks at once, use its `update_batch` action. Don't look for another way around this: tell the user.");
  }
  if (testCommand && /\bgh\s+pr\s+create\b/.test(cmd)) {
    const tree = treeHash();
    if (tree) {
      let receipt = null;
      try {
        receipt = JSON.parse(readFileSync(receiptFile(), "utf8"));
      } catch {}
      if (!receipt) {
        block(`run the tests before opening the pull request: \`${testCommand}\`, on its own (no \`;\`, pipes or \`|| true\`), and open the PR only if it passes.`);
      }
      if (receipt.tree !== tree) {
        block(`files changed since \`${testCommand}\` last passed (${receipt.at}). Run it again, on its own, and open the PR only if it passes.`);
      }
    }
  }
  allow();
}

// --- PreToolUse: work item writes ---
if (/azure-devops__wit_work_item_write$/.test(tool)) {
  const states = config.states || {};
  const guarded = new Map();
  for (const key of ["ready", "closed"]) {
    if (typeof states[key] === "string" && states[key]) guarded.set(states[key].toLowerCase(), key);
  }
  // Entering `inProgress` is the dev's move, but only for a story the PO approved (rule 5).
  const inProgressName = typeof states.inProgress === "string" ? states.inProgress.toLowerCase() : "";
  const notApproved = new Set([states.draft, states.closed].filter((v) => typeof v === "string" && v).map((v) => v.toLowerCase()));
  if (guarded.size === 0 && !inProgressName) allow();

  // The person's role, saved by `/orbit:setup`. Anything but a readable "po" counts as not the PO.
  let role = "";
  try {
    const file = process.env.ORBIT_USER_FILE || firstExisting(join(homedir(), ".claude"), USER_NAMES);
    role = String(JSON.parse(readFileSync(file, "utf8")).role || "").toLowerCase();
  } catch {}
  const readyName = String(states.ready || "").toLowerCase();
  if (role === "po" && guarded.get(readyName) === "ready") guarded.delete(readyName);
  if (guarded.size === 0 && !inProgressName) allow();

  // One entry per work item the call touches: update_batch carries several, each with its own id.
  const cache = readCache();
  const targets = Array.isArray(args.batchUpdates) && args.batchUpdates.length
    ? args.batchUpdates.map((u) => ({ id: u?.id, node: u }))
    : [{ id: args.id, node: args }];

  for (const { id, node } of targets) {
    // Type: given on create, remembered from an earlier read otherwise.
    const type = String(args.workItemType || cache[String(id)] || "").toLowerCase();
    if (type === taskType) continue;
    for (const value of statesWritten(node)) {
      if (inProgressName && value.toLowerCase() === inProgressName) {
        const approve = `The PO moves it to "${states.ready || "the ready state"}" first: in Azure Boards, or with /orbit:assign. Tell the user.`;
        if (id == null) {
          block(`a ${type || "story"} can't be created in "${value}": it starts in the flow's \`draft\` state. ${approve}`);
        }
        const known = cache[stateKey(id)];
        if (!type || !known) {
          block(`work item ${id} would move to "${value}", but its ${type ? "current state" : "type"} isn't known yet. Read it first (wit_work_item, action get) and retry: a story enters "${value}" only after the PO approved it.`);
        }
        if (notApproved.has(String(known).toLowerCase())) {
          block(`the agent can't move work item ${id} (a ${type}) from "${known}" to "${value}": the PO hasn't approved it. ${approve} If the PO just did, read the item again (wit_work_item, action get) and retry.`);
        }
        continue;
      }
      const key = guarded.get(value.toLowerCase());
      if (!key) continue;
      if (!type) {
        block(`work item ${id ?? ""} would move to "${value}", but its type isn't known yet. Read it first (wit_work_item, action get) and retry: a Task is allowed, a story is not.`);
      }
      if (key === "ready") {
        block(`the agent can't move a ${type} to "${value}" (the flow's \`ready\` state) here. Only the PO does that: in Azure Boards, or with /orbit:assign on a machine set up with the PO role (/orbit:setup po). Tell the user.`);
      }
      block(`the agent can't move a ${type} to "${value}" (the flow's \`${key}\` state). Only the PO does that, in Azure Boards. Tell the user to move it there.`);
    }
  }
}
allow();
