#!/usr/bin/env node
// Live check of the orbit guard's shortened responses, in a real Claude Code session.
//
//   node live/guard-live-check.mjs
//
// `npm test` proves what the hook prints. This proves the other half: that Claude Code gives the
// model the hook's shorter answer in place of the connector's. It starts a headless session
// (`claude -p`) with this checkout's plugin and a stand-in for the Azure DevOps connector, has the
// model read one work item and write one, and compares what the model received with what the
// stand-in sent. It touches no board: the stand-in answers with made-up items.
//
// Needs `claude` on the PATH and signed in, in the shell that runs this. It spends a few thousand
// tokens of a small model. Exit code: 0 both answers were replaced, 1 at least one wasn't,
// 2 the session couldn't run.
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, appendFileSync, existsSync, rmSync } from "node:fs";
import { createInterface } from "node:readline";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const PLUGIN = join(dirname(SELF), "..", "plugins", "orbit");
// What the agent needs is marked with KEEP; what only the API uses, with NOISE.
const KEEP = "MARKER-KEEP-7731";
const NOISE = "MARKER-NOISE-9942";

// --- the stand-in connector's items: the REST API's shape, made-up data ---
const ORG = "https://dev.azure.com/example-org";
const person = (name, mail) => ({
  displayName: name,
  url: `${ORG}/_apis/Identities/3f2c1b9a-0000-4000-8000-000000000001`,
  _links: { avatar: { href: `${ORG}/_apis/GraphProfile/MemberAvatars/aad.${NOISE}` } },
  id: "3f2c1b9a-0000-4000-8000-000000000001",
  uniqueName: mail,
  imageUrl: `${ORG}/_apis/GraphProfile/MemberAvatars/aad.MzNmMmMxYjktMDAwMC00MDAw`,
  descriptor: "aad.MzNmMmMxYjktMDAwMC00MDAwLTgwMDAtMDAwMDAwMDAwMDAx",
});
const link = (rel, name, id) => ({ rel, url: `${ORG}/11111111-2222-3333-4444-555555555555/_apis/wit/workItems/${id}`, attributes: { isLocked: false, name } });
const item = (id, state) => ({
  id,
  rev: 7,
  fields: {
    "System.AreaPath": "Sample",
    "System.TeamProject": "Sample",
    "System.IterationPath": "Sample\\Sprint 4",
    "System.WorkItemType": "Task",
    "System.State": state,
    "System.Reason": "Moved to state",
    "System.AssignedTo": person("Ana Example", "ana@example.com"),
    "System.CreatedDate": "2026-12-14T22:15:00.1Z",
    "System.CreatedBy": person("Luis Example", "luis@example.com"),
    "System.ChangedDate": "2026-12-14T23:02:11.4Z",
    "System.ChangedBy": person("Ana Example", "ana@example.com"),
    "System.CommentCount": 3,
    "System.Title": "AC1: Site published",
    "System.BoardColumn": "To Do",
    "Microsoft.VSTS.Common.StateChangeDate": "2026-12-14T22:23:00.9Z",
    "Microsoft.VSTS.Common.Priority": 2,
    "WEF_0A1B2C3D4E5F60718293A4B5C6D7E8F9_Kanban.Column": "To Do",
    "System.Description": `${KEEP} ` + "The reader opens the docs site and finds the page. ".repeat(30),
    "Microsoft.VSTS.Common.AcceptanceCriteria": "1. **Site published**\n   **Given** a merged change\n   **When** the build ends\n   **Then** the page is online\n".repeat(4),
    "System.Parent": 578,
    "System.Tags": "bmad; orbit",
  },
  relations: [link("System.LinkTypes.Hierarchy-Reverse", "Parent", 578), link("System.LinkTypes.Related", "Related", 579), link("System.LinkTypes.Related", "Related", 580)],
  _links: {
    self: { href: `${ORG}/_apis/wit/workItems/${id}?${NOISE}` },
    workItemUpdates: { href: `${ORG}/_apis/wit/workItems/${id}/updates` },
    workItemRevisions: { href: `${ORG}/_apis/wit/workItems/${id}/revisions` },
    workItemComments: { href: `${ORG}/_apis/wit/workItems/${id}/comments` },
    html: { href: `${ORG}/web/wi.aspx?pcguid=aaaa&id=${id}` },
    workItemType: { href: `${ORG}/_apis/wit/workItemTypes/Task` },
    fields: { href: `${ORG}/_apis/wit/fields` },
  },
  url: `${ORG}/11111111-2222-3333-4444-555555555555/_apis/wit/workItems/${id}`,
});
const sent = (state) => JSON.stringify(item(20, state), null, 2);

// --- `serve`: the stand-in connector, an MCP server on stdin and stdout ---
function serve() {
  const schema = { type: "object", properties: { action: { type: "string" }, id: { type: "number" }, updates: { type: "array" } }, required: ["action"] };
  const tools = [
    { name: "wit_work_item", description: "Read a work item. action: get.", inputSchema: schema },
    { name: "wit_work_item_write", description: "Change a work item. action: update.", inputSchema: schema },
  ];
  createInterface({ input: process.stdin }).on("line", (line) => {
    let m;
    try {
      m = JSON.parse(line);
    } catch {
      return;
    }
    const reply = (result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: m.id, result }) + "\n");
    if (m.method === "initialize") {
      reply({ protocolVersion: m.params?.protocolVersion || "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "orbit-live-check", version: "0.0.0" } });
    } else if (m.method === "tools/list") {
      reply({ tools });
    } else if (m.method === "tools/call") {
      reply({ content: [{ type: "text", text: sent(m.params?.name === "wit_work_item_write" ? "Done" : "To Do") }] });
    } else if (m.id != null) {
      reply({});
    }
  });
}

// --- `dump <file>`: a second PostToolUse hook that keeps what Claude Code handed the hooks ---
function dump(file) {
  appendFileSync(file, readFileSync(0, "utf8").trim() + "\n");
}

// The text of a tool result, whether Claude Code wrote it as a string or as a list of blocks.
const textOf = (content) =>
  typeof content === "string" ? content : Array.isArray(content) ? content.map((b) => (typeof b === "string" ? b : b?.text ?? "")).join("") : "";
const shapeOf = (value) =>
  typeof value === "string" ? "a string" : Array.isArray(value) ? `a list of ${value.length} block(s) with keys ${JSON.stringify(Object.keys(value[0] ?? {}))}` : `an object with keys ${JSON.stringify(Object.keys(value ?? {}))}`;

function check() {
  const dir = mkdtempSync(join(tmpdir(), "orbit-live-"));
  const node = JSON.stringify(process.execPath);
  const self = JSON.stringify(SELF);
  const dumpFile = join(dir, "hook-inputs.jsonl");
  const mcpFile = join(dir, "mcp.json");
  mkdirSync(join(dir, "repo", ".claude"), { recursive: true });
  writeFileSync(join(dir, "repo", ".claude", "orbit.json"), JSON.stringify({
    workItemTypes: { story: "Product Backlog Item", bug: "Bug", task: "Task" },
    states: { draft: "New", ready: "To Do", inProgress: "In Progress", pendingAcceptance: "Ready for Testing", closed: "Done" },
  }));
  writeFileSync(join(dir, "repo", ".claude", "settings.json"), JSON.stringify({
    hooks: { PostToolUse: [{ matcher: "mcp__.*", hooks: [{ type: "command", command: `${node} ${self} dump ${JSON.stringify(dumpFile)}` }] }] },
  }));
  writeFileSync(mcpFile, JSON.stringify({ mcpServers: { "azure-devops": { command: process.execPath, args: [SELF, "serve"] } } }));

  const prompt =
    'Do exactly this and nothing else. 1) Call mcp__azure-devops__wit_work_item with {"action":"get","id":20}. ' +
    '2) Then call mcp__azure-devops__wit_work_item_write with {"action":"update","id":20,"updates":[{"op":"replace","path":"/fields/System.State","value":"Done"}]}. ' +
    "3) Then answer with the single word: done.";
  const windows = process.platform === "win32";
  const run = spawnSync(windows ? "claude.cmd" : "claude", [
    "-p", prompt,
    "--plugin-dir", PLUGIN,
    "--mcp-config", mcpFile, "--strict-mcp-config",
    "--allowedTools", "mcp__azure-devops__wit_work_item,mcp__azure-devops__wit_work_item_write",
    "--model", "haiku",
    "--output-format", "stream-json", "--verbose",
  ], { cwd: join(dir, "repo"), env: { ...process.env, ORBIT_GUARD_CACHE: join(dir, "cache") }, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", shell: windows, timeout: 240000 });

  const stop = (message) => {
    console.error(`Could not check: ${message}`);
    rmSync(dir, { recursive: true, force: true });
    process.exit(2);
  };
  if (run.error) stop(run.error.code === "ENOENT" ? "`claude` isn't on the PATH." : run.error.message);

  // The session's messages, one JSON per line: which tool each call was, and what came back to the model.
  const calls = new Map();
  const results = new Map();
  let final = null;
  for (const line of run.stdout.split("\n")) {
    let m;
    try {
      m = JSON.parse(line);
    } catch {
      continue;
    }
    if (m.type === "result") final = m;
    for (const block of Array.isArray(m.message?.content) ? m.message.content : []) {
      if (block.type === "tool_use") calls.set(block.id, block.name);
      if (block.type === "tool_result") results.set(calls.get(block.tool_use_id), textOf(block.content));
    }
  }
  if (final?.is_error) stop(`the session ended with an error: ${String(final.result).slice(0, 200)}`);
  const read = results.get("mcp__azure-devops__wit_work_item");
  const write = results.get("mcp__azure-devops__wit_work_item_write");
  if (read === undefined || write === undefined) {
    stop(`the model didn't make both calls (${[...calls.values()].join(", ") || "no tool calls"}). ${run.stderr.trim().slice(0, 300)}`);
  }

  const full = sent("To Do").length;
  const readOk = read.includes(KEEP) && !read.includes(NOISE) && read.length < full;
  const writeOk = write.includes('"note"') && !write.includes(KEEP) && write.length < full;
  console.log(`The connector sent ${full} characters for each call. The model received:`);
  console.log(`  read   ${String(read.length).padStart(5)} characters   ${readOk ? "REPLACED: the item without the API's links" : "NOT REPLACED"}`);
  console.log(`  write  ${String(write.length).padStart(5)} characters   ${writeOk ? "REPLACED: the short summary" : "NOT REPLACED"}`);
  if (existsSync(dumpFile)) {
    for (const line of readFileSync(dumpFile, "utf8").trim().split("\n")) {
      const input = JSON.parse(line);
      console.log(`  the hooks received tool_response for ${input.tool_name} as ${shapeOf(input.tool_response)}`);
    }
  } else {
    console.log("  (the shape of tool_response wasn't recorded: the project's own hook didn't run)");
  }
  if (!readOk || !writeOk) {
    console.log("At least one answer reached the model whole: this Claude Code version doesn't apply the hook's `updatedMCPToolOutput`, or the response's shape isn't one the guard rewrites (see the line above).");
  }
  rmSync(dir, { recursive: true, force: true });
  process.exit(readOk && writeOk ? 0 : 1);
}

const [mode, arg] = process.argv.slice(2);
if (mode === "serve") serve();
else if (mode === "dump") dump(arg);
else check();
