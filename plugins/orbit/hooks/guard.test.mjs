// Tests for guard.mjs. Each test runs the hook as Claude Code does: JSON on stdin, exit code out.
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const GUARD = fileURLToPath(new URL("./guard.mjs", import.meta.url));
const WRITE = "mcp__plugin_orbit_azure-devops__wit_work_item_write";
const READ = "mcp__plugin_orbit_azure-devops__wit_work_item";
const CONFIG = {
  workItemTypes: { story: "Product Backlog Item", bug: "Bug", task: "Task" },
  states: { draft: "New", ready: "Ready", inProgress: "In Progress", pendingAcceptance: "Ready for testing", closed: "Done" },
};

let repo, cache;
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "guard-repo-"));
  cache = mkdtempSync(join(tmpdir(), "guard-cache-"));
  mkdirSync(join(repo, ".claude"));
  writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify(CONFIG));
});
afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
  rmSync(cache, { recursive: true, force: true });
});

// The person's own file (their role) lives in the home folder; tests point the guard at a throwaway one.
const userFile = () => join(cache, "orbit.user.json");
const asRole = (role) => writeFileSync(userFile(), JSON.stringify({ role }));

function run(input, { dir = repo, projectDir = dir, raw } = {}) {
  const r = spawnSync(process.execPath, [GUARD], {
    input: raw ?? JSON.stringify({ cwd: dir, ...input }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir, ORBIT_GUARD_CACHE: cache, ORBIT_USER_FILE: userFile() },
    encoding: "utf8",
  });
  return { code: r.status, err: r.stderr, out: r.stdout };
}
const pre = (tool_name, tool_input, opts) => run({ hook_event_name: "PreToolUse", tool_name, tool_input }, opts);
const post = (tool_name, tool_input, tool_response) =>
  run({ hook_event_name: "PostToolUse", tool_name, tool_input, tool_response });
const bash = (command, opts) => pre("Bash", { command }, opts);
const setState = (id, value) =>
  pre(WRITE, { action: "update", id, updates: [{ op: "add", path: "/fields/System.State", value }] });
const sawItem = (id, type) =>
  post(READ, { action: "get", id }, JSON.stringify({ id, rev: 3, fields: { "System.WorkItemType": type } }));
const sawItemIn = (id, type, state) =>
  post(READ, { action: "get", id }, JSON.stringify({ id, rev: 3, fields: { "System.WorkItemType": type, "System.State": state } }));

// --- closing keywords in git and gh ---

test("blocks a commit that says Fixes AB#", () => {
  const r = bash('git commit -m "Add export. Fixes AB#123"');
  assert.equal(r.code, 2);
  assert.match(r.err, /closing keyword/);
});

test("blocks every closing keyword, in any case, with a colon or a space", () => {
  for (const k of ["fix", "Fixed", "close", "Closes", "CLOSED", "resolve", "Resolves", "resolved"]) {
    assert.equal(bash(`git commit -m "${k} AB#7"`).code, 2, k);
    assert.equal(bash(`git commit -m "${k}: AB#7"`).code, 2, `${k}:`);
  }
});

test("blocks closing keywords in gh pr create, edit, merge and comment", () => {
  for (const sub of ["create --title x --body", "edit 5 --body", "merge 5 --body", "comment 5 --body"]) {
    assert.equal(bash(`gh pr ${sub} "Closes AB#12"`).code, 2, sub);
  }
});

test("allows a commit and a PR that only mention AB#", () => {
  assert.equal(bash('git commit -m "AB#123 add export"').code, 0);
  assert.equal(bash('gh pr create --title "AB#123 export" --body "Story: AB#123"').code, 0);
});

test("allows closing keywords that aren't next to AB#", () => {
  assert.equal(bash('git commit -m "Fix the date parser (AB#123)"').code, 0);
  assert.equal(bash('git commit -m "Fixes #45"').code, 0);
});

test("ignores commands that don't write to git or a PR", () => {
  assert.equal(bash('grep -r "Fixes AB#1" docs/').code, 0);
  assert.equal(bash('echo "Closes AB#9"').code, 0);
});

// --- story states ---

test("blocks moving a story to ready or closed", () => {
  sawItem(10, "Product Backlog Item");
  for (const state of ["Ready", "Done"]) {
    const r = setState(10, state);
    assert.equal(r.code, 2, state);
    assert.match(r.err, /Only the PO/);
  }
});

test("blocks a bug the same way as a story", () => {
  sawItem(11, "Bug");
  assert.equal(setState(11, "Done").code, 2);
});

test("compares state names without caring about case", () => {
  sawItem(10, "Product Backlog Item");
  assert.equal(setState(10, "done").code, 2);
});

test("allows the states the dev owns: in progress and pending acceptance", () => {
  sawItemIn(10, "Product Backlog Item", "Ready");
  assert.equal(setState(10, "In Progress").code, 0);
  assert.equal(setState(10, "Ready for testing").code, 0);
});

test("allows closing a Task, even though Done is also the story's closed state", () => {
  sawItem(20, "Task");
  assert.equal(setState(20, "Done").code, 0);
});

test("blocks a guarded state on an item it hasn't seen, and asks to read it first", () => {
  const r = setState(99, "Done");
  assert.equal(r.code, 2);
  assert.match(r.err, /Read it first/);
});

test("allows other fields on an item it hasn't seen", () => {
  const r = pre(WRITE, { action: "update", id: 99, updates: [{ op: "add", path: "/fields/System.Title", value: "Done" }] });
  assert.equal(r.code, 0);
});

test("on create, uses the type in the call", () => {
  const fields = [{ name: "System.State", value: "Ready" }];
  assert.equal(pre(WRITE, { action: "create", workItemType: "Product Backlog Item", fields }).code, 2);
  assert.equal(pre(WRITE, { action: "create", workItemType: "Task", fields: [{ name: "System.State", value: "Done" }] }).code, 0);
});

test("finds the state in every shape the call can take", () => {
  sawItem(10, "Product Backlog Item");
  const shapes = [
    { updates: [{ op: "replace", path: "/fields/System.State", value: "Done" }] },
    { fields: [{ name: "System.State", value: "Done" }] },
    { fields: { "System.State": "Done" } },
    { updates: [{ id: 10, changes: [{ path: "/fields/System.State", value: "Done" }] }] },
  ];
  for (const shape of shapes) {
    assert.equal(pre(WRITE, { action: "update", id: 10, ...shape }).code, 2, JSON.stringify(shape));
  }
});

test("works with the tool name a repo's own .mcp.json gives", () => {
  sawItem(10, "Product Backlog Item");
  const r = pre("mcp__azure-devops__wit_work_item_write", { action: "update", id: 10, fields: { "System.State": "Done" } });
  assert.equal(r.code, 2);
});

// --- remembering types (PostToolUse) ---

test("remembers every item of a batch read", () => {
  const response = JSON.stringify([
    { id: 30, rev: 1, fields: { "System.WorkItemType": "Task" } },
    { id: 31, rev: 4, fields: { "System.WorkItemType": "Product Backlog Item" } },
  ]);
  post(READ, { action: "get_batch", ids: [30, 31] }, response);
  assert.equal(setState(30, "Done").code, 0);
  assert.equal(setState(31, "Done").code, 2);
});

test("remembers the type when the response arrives as text inside a content list", () => {
  const text = JSON.stringify({ id: 40, rev: 2, fields: { "System.WorkItemType": "Task" } });
  post(READ, { action: "get", id: 40 }, [{ type: "text", text }]);
  assert.equal(setState(40, "Done").code, 0);
});

test("remembers a Task it has just created", () => {
  post(WRITE, { action: "add_child", workItemType: "Task" }, JSON.stringify({ id: 50, rev: 1, fields: { "System.WorkItemType": "Task" } }));
  assert.equal(setState(50, "Done").code, 0);
});

test("PostToolUse never blocks", () => {
  assert.equal(sawItem(10, "Product Backlog Item").code, 0);
  assert.equal(post(READ, { action: "get", id: 1 }, "not json at all").code, 0);
});

// --- when the guard stays out of the way ---

test("does nothing in a repo without .claude/orbit.json", () => {
  const other = mkdtempSync(join(tmpdir(), "guard-other-"));
  try {
    assert.equal(bash('git commit -m "Fixes AB#1"', { dir: other }).code, 0);
    assert.equal(pre(WRITE, { id: 1, fields: { "System.State": "Done" } }, { dir: other }).code, 0);
  } finally {
    rmSync(other, { recursive: true, force: true });
  }
});

test("allows state changes while the config has no states yet", () => {
  writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify({ project: "", states: {} }));
  assert.equal(setState(99, "Done").code, 0);
});

test("allows the call when its own input can't be read", () => {
  assert.equal(run({}, { raw: "{ not json" }).code, 0);
  writeFileSync(join(repo, ".claude", "orbit.json"), "{ broken");
  assert.equal(bash('git commit -m "Fixes AB#1"').code, 0);
});

// --- the board didn't keep the state that was asked for ---

const wrote = (id, asked, got) =>
  post(WRITE, { action: "update", id, updates: [{ op: "replace", path: "/fields/System.State", value: asked }] },
    JSON.stringify({ id, rev: 9, fields: { "System.WorkItemType": "Product Backlog Item", "System.State": got } }));

test("says so when the board shows another state after a change", () => {
  const r = wrote(10, "Ready for testing", "In Progress");
  assert.equal(r.code, 2);
  assert.match(r.err, /asked to move to "Ready for testing" but the board shows "In Progress"/);
});

test("stays quiet when the board kept the state, or the response doesn't show one", () => {
  assert.equal(wrote(10, "Ready for testing", "ready for testing").code, 0);
  const noState = post(WRITE, { action: "update", id: 10, updates: [{ path: "/fields/System.State", value: "In Progress" }] }, "ok");
  assert.equal(noState.code, 0);
});

test("doesn't compare states on a write that changed none", () => {
  const r = post(WRITE, { action: "update", id: 10, updates: [{ path: "/fields/System.Title", value: "x" }] },
    JSON.stringify({ id: 10, rev: 2, fields: { "System.WorkItemType": "Task", "System.State": "To Do" } }));
  assert.equal(r.code, 0);
});

// --- tests must pass on the current code before gh pr create ---

const PR = 'gh pr create --base main --title "AB#1 x" --body "AB#1"';
function gitRepo() {
  const g = (...a) => execFileSync("git", a, { cwd: repo, stdio: "ignore" });
  g("init", "-q", "-b", "main");
  g("config", "user.email", "t@example.com");
  g("config", "user.name", "t");
  writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify({ ...CONFIG, testCommand: "npm test" }));
  writeFileSync(join(repo, "a.js"), "1\n");
  g("add", "-A");
  g("commit", "-q", "-m", "init");
  return g;
}
const ran = (command, tool_response = { stdout: "ok", stderr: "", interrupted: false }) =>
  post("Bash", { command }, tool_response);
const failedRun = (command) =>
  run({ hook_event_name: "PostToolUseFailure", tool_name: "Bash", tool_input: { command }, error: "Exit code 1" });

test("blocks gh pr create until the test command has run", () => {
  gitRepo();
  const r = bash(PR);
  assert.equal(r.code, 2);
  assert.match(r.err, /run the tests before opening the pull request: `npm test`/);
});

test("allows gh pr create once the test command passed on this code", () => {
  gitRepo();
  ran("npm test");
  assert.equal(bash(PR).code, 0);
});

test("committing the tested code keeps the pass; changing a file doesn't", () => {
  const g = gitRepo();
  writeFileSync(join(repo, "b.js"), "new\n");
  ran("cd . && npm test 2>&1");
  g("add", "-A");
  g("commit", "-q", "-m", "AB#1 b");
  assert.equal(bash(PR).code, 0, "same files, now committed");
  writeFileSync(join(repo, "a.js"), "2\n");
  const r = bash(PR);
  assert.equal(r.code, 2);
  assert.match(r.err, /files changed since `npm test` last passed/);
});

// git settles "did this file change?" by the file's size and times when it can, and reads the file
// only when the file is as new as the index. The guard works on a copy of the index: a copy that
// counts as newer than every file makes git trust the size and the times alone, and a change that
// keeps the size, made in the second git last saw the file, then goes unseen.
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const untilNextSecond = () => sleep(1000 - (Date.now() % 1000) + 30);
const seconds = (file) => {
  const st = statSync(file);
  return `${Math.floor(st.mtimeMs / 1000)} ${Math.floor(st.ctimeMs / 1000)}`;
};

test("a change that keeps a file's size, made in the second git last saw the file, is still a change", (t) => {
  const g = gitRepo();
  const file = join(repo, "a.js");
  // Commit, record the pass and change the file, all inside one second. On a slow machine a
  // second can run out in the middle: then the times alone show the change, so try again.
  let inOneSecond = false;
  for (const content of ["a\n", "b\n", "c\n", "d\n", "e\n"]) {
    untilNextSecond();
    writeFileSync(file, content);
    g("commit", "-q", "-a", "-m", "AB#1 same size");
    const committed = seconds(file);
    ran("npm test");
    writeFileSync(file, "z\n");
    inOneSecond = seconds(file) === committed;
    if (inOneSecond) break;
  }
  if (!inOneSecond) return t.skip("the steps never fit in one second on this machine");
  // The pull request comes later, as it does for a person: in another second.
  untilNextSecond();
  const r = bash(PR);
  assert.equal(r.code, 2, "the file isn't the one the tests passed on");
  assert.match(r.err, /files changed since `npm test` last passed/);
});

test("an untracked new file also counts as a change", () => {
  gitRepo();
  ran("npm test");
  writeFileSync(join(repo, "c.js"), "x\n");
  assert.equal(bash(PR).code, 2);
});

test("doesn't count a run whose exit code is masked, or another command", () => {
  gitRepo();
  for (const cmd of ["npm test || true", "npm test | tail -5", "npm test; echo done", "npm run lint", "echo npm tes"]) {
    ran(cmd);
    assert.equal(bash(PR).code, 2, cmd);
  }
});

test("doesn't count a command that only mentions the test command", () => {
  gitRepo();
  for (const cmd of [
    'git commit -m "AB#1 make npm test pass"',
    'echo "npm test"',
    "cat > report.md <<'EOF'\nRan npm test: 3 pass\nEOF",
    "npm test -- --test-name-pattern=AC1",
    "cd src && npm test && echo ok",
  ]) {
    ran(cmd);
    assert.equal(bash(PR).code, 2, cmd);
  }
});

test("counts the test command with its errors sent to the output", () => {
  gitRepo();
  ran("npm test 2>&1");
  assert.equal(bash(PR).code, 0);
});

test("doesn't count an interrupted run", () => {
  gitRepo();
  ran("npm test", { stdout: "", stderr: "", interrupted: true });
  assert.equal(bash(PR).code, 2);
});

test("a failed run cancels an earlier pass on the same code", () => {
  gitRepo();
  ran("npm test");
  failedRun("npm test");
  assert.equal(bash(PR).code, 2);
});

test("the test gate is off without testCommand, and outside a git repo", () => {
  assert.equal(bash(PR).code, 0, "no testCommand");
  writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify({ ...CONFIG, testCommand: "npm test" }));
  assert.equal(bash(PR).code, 0, "not a git repo");
});

test("the test gate leaves the dev's staging area alone", () => {
  const g = gitRepo();
  writeFileSync(join(repo, "staged.js"), "s\n");
  g("add", "staged.js");
  writeFileSync(join(repo, "unstaged.js"), "u\n");
  ran("npm test");
  bash(PR);
  const status = execFileSync("git", ["status", "--porcelain"], { cwd: repo, encoding: "utf8" });
  assert.match(status, /^A  staged\.js$/m);
  assert.match(status, /^\?\? unstaged\.js$/m);
});

test("other gh pr commands aren't gated on tests", () => {
  gitRepo();
  assert.equal(bash("gh pr view 5 --json state").code, 0);
  assert.equal(bash('gh pr comment 5 --body "AB#1 ready"').code, 0);
});

// --- a story built in its own git worktree (take-task asks for one) ---

// A worktree where Claude Code puts them, under .claude/worktrees/. The session started in the repo
// and moved into the worktree: commands run there, and CLAUDE_PROJECT_DIR is still the repo.
function worktree(g, name = "ab1", folder = join(repo, ".claude", "worktrees", name)) {
  g("worktree", "add", "-q", folder, "-b", `feature/AB1-${name}`);
  const at = { dir: folder, projectDir: repo };
  const passed = { stdout: "ok", stderr: "", interrupted: false };
  return {
    dir: at.dir,
    ran: (command) => run({ hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command }, tool_response: passed }, at),
    pr: () => bash(PR, at),
  };
}

test("in a story's worktree, a test pass counts for the worktree's code and for no other checkout", () => {
  const wt = worktree(gitRepo());
  ran("npm test");
  assert.equal(wt.pr().code, 2, "a pass in the main checkout says nothing about the worktree");
  wt.ran("npm test");
  assert.equal(wt.pr().code, 0);
  writeFileSync(join(repo, "a.js"), "changed in the main checkout\n");
  assert.equal(wt.pr().code, 0, "the main checkout's files aren't this branch's code");
  writeFileSync(join(wt.dir, "a.js"), "2\n");
  assert.equal(wt.pr().code, 2);
});

// The repo adopted the flow and hasn't committed .claude/orbit.json yet: a worktree has none, and
// the guard finds the config in the main checkout instead.
function gitRepoWithUncommittedConfig() {
  const g = (...a) => execFileSync("git", a, { cwd: repo, stdio: "ignore" });
  g("init", "-q", "-b", "main");
  g("config", "user.email", "t@example.com");
  g("config", "user.name", "t");
  writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify({ ...CONFIG, testCommand: "npm test" }));
  writeFileSync(join(repo, ".gitignore"), ".claude/\n");
  writeFileSync(join(repo, "a.js"), "1\n");
  g("add", "-A");
  g("commit", "-q", "-m", "init");
  return g;
}
const judgedByItsOwnCode = (wt) => {
  assert.equal(wt.pr().code, 2, "the gate is on: the main checkout's config applies");
  wt.ran("npm test");
  assert.equal(wt.pr().code, 0);
  writeFileSync(join(wt.dir, "a.js"), "2\n");
  const r = wt.pr();
  assert.equal(r.code, 2, "the worktree's code changed after the pass");
  assert.match(r.err, /files changed since `npm test` last passed/);
};

test("a worktree whose branch doesn't carry the flow's config is still judged by its own code", () => {
  judgedByItsOwnCode(worktree(gitRepoWithUncommittedConfig()));
});

test("so is a worktree outside the repo's folder", () => {
  const outside = mkdtempSync(join(tmpdir(), "guard-worktree-"));
  try {
    judgedByItsOwnCode(worktree(gitRepoWithUncommittedConfig(), "ab2", join(outside, "ab2")));
  } finally {
    rmSync(outside, { recursive: true, force: true });
  }
});

// --- update_batch: each entry is judged by its own work item ---

const batch = (...pairs) =>
  pre(WRITE, { action: "update_batch", batchUpdates: pairs.map(([id, value]) => ({ id, op: "Replace", path: "/fields/System.State", value })) });

test("a batch that closes known Tasks is allowed", () => {
  sawItem(20, "Task");
  sawItem(21, "Task");
  assert.equal(batch([20, "Done"], [21, "Done"]).code, 0);
});

test("a batch is blocked by the one story in it, named by id", () => {
  sawItem(20, "Task");
  sawItem(10, "Product Backlog Item");
  const r = batch([20, "Done"], [10, "Done"]);
  assert.equal(r.code, 2);
  assert.match(r.err, /Only the PO/);
});

test("a batch with an item it hasn't seen asks to read that item", () => {
  sawItem(20, "Task");
  const r = batch([20, "Done"], [77, "Done"]);
  assert.equal(r.code, 2);
  assert.match(r.err, /work item 77 .*Read it first/);
});

test("a batch that moves a story to pending acceptance and closes its Task is allowed", () => {
  sawItem(20, "Task");
  sawItem(10, "Product Backlog Item");
  assert.equal(batch([20, "Done"], [10, "Ready for testing"]).code, 0);
});

test("remembers types from the escaped body an add_child or batch call returns", () => {
  const body = JSON.stringify({ id: 60, rev: 1, fields: { "System.WorkItemType": "Task", "System.State": "To Do" } });
  post(WRITE, { action: "add_child", parentId: 10, workItemType: "Task" }, [{ type: "text", text: JSON.stringify({ count: 1, value: [{ code: 200, body }] }) }]);
  assert.equal(setState(60, "Done").code, 0);
});

// --- finding the repo ---

test("finds the repo from a subfolder", () => {
  const sub = join(repo, "src", "deep");
  mkdirSync(sub, { recursive: true });
  const r = run({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: 'git commit -m "Fixes AB#1"' }, cwd: sub });
  assert.equal(r.code, 2);
});

test("a session opened in the parent folder is still guarded when the command starts with cd <repo>", () => {
  const parent = mkdtempSync(join(tmpdir(), "guard-parent-"));
  try {
    for (const cd of [`cd ${repo} &&`, `cd "${repo}" &&`, `cd '${repo}';`]) {
      const r = bash(`${cd} git commit -m "Fixes AB#1"`, { dir: parent });
      assert.equal(r.code, 2, cd);
    }
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test("the call's folder wins over the session's project folder", () => {
  const parent = mkdtempSync(join(tmpdir(), "guard-parent-"));
  try {
    const r = spawnSync(process.execPath, [GUARD], {
      input: JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: 'git commit -m "Fixes AB#1"' }, cwd: repo }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: parent, ORBIT_GUARD_CACHE: cache },
      encoding: "utf8",
    });
    assert.equal(r.status, 2);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test("the test gate works through cd <repo>, for the tests and for the PR", () => {
  const parent = mkdtempSync(join(tmpdir(), "guard-parent-"));
  try {
    writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify({ ...CONFIG, testCommand: "npm test" }));
    execFileSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(join(repo, "a.txt"), "1");
    assert.equal(bash(`cd ${repo} && gh pr create --title "AB#1 x"`, { dir: parent }).code, 2);
    run({ hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command: `cd ${repo} && npm test` }, tool_response: { stdout: "ok" } }, { dir: parent });
    assert.equal(bash(`cd ${repo} && gh pr create --title "AB#1 x"`, { dir: parent }).code, 0);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test("a folder with no orbit repo above it is left alone", () => {
  const other = mkdtempSync(join(tmpdir(), "guard-other-"));
  try {
    assert.equal(bash('git commit -m "Fixes AB#1"', { dir: other }).code, 0);
  } finally {
    rmSync(other, { recursive: true, force: true });
  }
});

// --- the PO's own machine: releasing a story to the devs ---

test("with the PO role, a story can move to ready", () => {
  asRole("po");
  sawItem(31, "Product Backlog Item");
  assert.equal(setState(31, "Ready").code, 0);
  assert.equal(setState(31, "ready").code, 0);
});

test("with the PO role, closing a story is still blocked", () => {
  asRole("po");
  sawItem(31, "Product Backlog Item");
  const r = setState(31, "Done");
  assert.equal(r.code, 2);
  assert.match(r.err, /Only the PO does that, in Azure Boards/);
});

test("with the PO role, a batch that readies one story and closes another is blocked by the second", () => {
  asRole("po");
  sawItem(31, "Product Backlog Item");
  sawItem(32, "Product Backlog Item");
  const r = pre(WRITE, {
    action: "update_batch",
    batchUpdates: [
      { id: 31, updates: [{ op: "add", path: "/fields/System.State", value: "Ready" }] },
      { id: 32, updates: [{ op: "add", path: "/fields/System.State", value: "Done" }] },
    ],
  });
  assert.equal(r.code, 2);
  assert.match(r.err, /"Done"/);
});

test("any other role, no role, or a broken file keeps ready blocked, and says who can", () => {
  sawItem(31, "Product Backlog Item");
  for (const role of ["dev", "lead", "", 7]) {
    asRole(role);
    const r = setState(31, "Ready");
    assert.equal(r.code, 2, String(role));
    assert.match(r.err, /assign/);
  }
  writeFileSync(userFile(), "{ not json");
  assert.equal(setState(31, "Ready").code, 2);
  rmSync(userFile());
  assert.equal(setState(31, "Ready").code, 2);
});

// --- repos and machines set up before the plugin was renamed from ai-flow to orbit ---

test("a repo that still has .claude/ai-flow.json is guarded the same", () => {
  rmSync(join(repo, ".claude", "orbit.json"));
  writeFileSync(join(repo, ".claude", "ai-flow.json"), JSON.stringify(CONFIG));
  assert.equal(setState(5, "Done").code, 2);
  assert.equal(bash('git commit -m "Fixes AB#5"').code, 2);
});

test("when both config files exist, the new one is the one in force", () => {
  writeFileSync(join(repo, ".claude", "ai-flow.json"), JSON.stringify({ ...CONFIG, states: { ...CONFIG.states, closed: "Closed" } }));
  assert.equal(setState(5, "Done").code, 2);
});

test("the PO role saved under the old name still counts", () => {
  const home = mkdtempSync(join(tmpdir(), "guard-home-"));
  mkdirSync(join(home, ".claude"));
  writeFileSync(join(home, ".claude", "ai-flow.user.json"), JSON.stringify({ role: "po" }));
  const env = { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_PROJECT_DIR: repo, ORBIT_GUARD_CACHE: cache };
  delete env.ORBIT_USER_FILE;
  const input = { cwd: repo, hook_event_name: "PreToolUse", tool_name: WRITE, tool_input: { action: "update", id: 5, updates: [{ op: "add", path: "/fields/System.State", value: "Ready" }] } };
  const r = spawnSync(process.execPath, [GUARD], { input: JSON.stringify(input), env, encoding: "utf8" });
  rmSync(home, { recursive: true, force: true });
  assert.equal(r.status, 0, r.stderr);
});

// --- repos and machines set up when the plugin was called orbita (2.x) ---

test("a repo that still has .claude/orbita.json is guarded the same", () => {
  rmSync(join(repo, ".claude", "orbit.json"), { force: true });
  rmSync(join(repo, ".claude", "ai-flow.json"), { force: true });
  writeFileSync(join(repo, ".claude", "orbita.json"), JSON.stringify(CONFIG));
  assert.equal(setState(5, "Done").code, 2);
  assert.equal(bash('git commit -m "Fixes AB#5"').code, 2);
});

test("the PO role saved under the orbita name still counts", () => {
  const home = mkdtempSync(join(tmpdir(), "guard-home-"));
  mkdirSync(join(home, ".claude"));
  writeFileSync(join(home, ".claude", "orbita.user.json"), JSON.stringify({ role: "po" }));
  const env = { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_PROJECT_DIR: repo, ORBIT_GUARD_CACHE: cache };
  delete env.ORBIT_USER_FILE;
  const input = { cwd: repo, hook_event_name: "PreToolUse", tool_name: WRITE, tool_input: { action: "update", id: 5, updates: [{ op: "add", path: "/fields/System.State", value: "Ready" }] } };
  const r = spawnSync(process.execPath, [GUARD], { input: JSON.stringify(input), env, encoding: "utf8" });
  rmSync(home, { recursive: true, force: true });
  assert.equal(r.status, 0, r.stderr);
});

// --- a story enters in progress only after the PO approved it ---

test("blocks moving a story from draft to in progress, and says who approves it", () => {
  sawItemIn(10, "Product Backlog Item", "New");
  const r = setState(10, "In Progress");
  assert.equal(r.code, 2);
  assert.match(r.err, /from "New" to "In Progress".*PO moves it to "Ready"/);
});

test("a bug in draft is blocked the same way, and so is reopening a closed story", () => {
  sawItemIn(11, "Bug", "New");
  assert.equal(setState(11, "In Progress").code, 2);
  sawItemIn(12, "Product Backlog Item", "Done");
  assert.equal(setState(12, "In Progress").code, 2);
});

test("allows in progress from ready, when resuming, and when the PO sent the story back", () => {
  for (const [id, state] of [[10, "Ready"], [11, "in progress"], [12, "Ready for testing"]]) {
    sawItemIn(id, "Product Backlog Item", state);
    assert.equal(setState(id, "In Progress").code, 0, state);
  }
});

test("a story whose state it hasn't seen can't enter in progress: it asks to read it first", () => {
  sawItem(10, "Product Backlog Item");
  const r = setState(10, "In Progress");
  assert.equal(r.code, 2);
  assert.match(r.err, /Read it first/);
  assert.match(setState(98, "In Progress").err, /Read it first/);
});

test("a Task enters in progress without any of this", () => {
  sawItem(20, "Task");
  assert.equal(setState(20, "In Progress").code, 0);
});

test("a story can't be created already in progress", () => {
  const fields = [{ name: "System.State", value: "In Progress" }];
  const r = pre(WRITE, { action: "create", workItemType: "Product Backlog Item", fields });
  assert.equal(r.code, 2);
  assert.match(r.err, /created/);
  assert.equal(pre(WRITE, { action: "create", workItemType: "Task", fields }).code, 0);
});

test("the PO role doesn't skip the approval either: draft to in progress stays blocked", () => {
  asRole("po");
  sawItemIn(10, "Product Backlog Item", "New");
  assert.equal(setState(10, "In Progress").code, 2);
});

test("remembers the state the board showed after a write", () => {
  sawItemIn(10, "Product Backlog Item", "New");
  post(WRITE, { action: "update", id: 10, updates: [{ op: "replace", path: "/fields/System.State", value: "Ready" }] },
    JSON.stringify({ id: 10, rev: 4, fields: { "System.WorkItemType": "Product Backlog Item", "System.State": "Ready" } }));
  assert.equal(setState(10, "In Progress").code, 0);
});

test("remembers each item's own state from a batch read", () => {
  post(READ, { action: "get_batch", ids: [30, 31] }, JSON.stringify([
    { id: 30, rev: 1, fields: { "System.State": "Ready", "System.WorkItemType": "Product Backlog Item" } },
    { id: 31, rev: 4, fields: { "System.State": "New", "System.WorkItemType": "Product Backlog Item" } },
  ]));
  assert.equal(setState(30, "In Progress").code, 0);
  assert.equal(setState(31, "In Progress").code, 2);
});

test("a batch is blocked by the one story still in draft, named by id", () => {
  sawItem(20, "Task");
  sawItemIn(10, "Product Backlog Item", "New");
  const r = batch([20, "In Progress"], [10, "In Progress"]);
  assert.equal(r.code, 2);
  assert.match(r.err, /work item 10 /);
});

test("the in-progress rule is off while the config has no in-progress state", () => {
  writeFileSync(join(repo, ".claude", "orbit.json"), JSON.stringify({ ...CONFIG, states: { ready: "Ready", closed: "Done" } }));
  sawItemIn(10, "Product Backlog Item", "New");
  assert.equal(setState(10, "In Progress").code, 0);
});

// --- writes to Boards from the terminal go around every check above ---

test("blocks a work item write sent to the REST API from the terminal", () => {
  const url = "https://dev.azure.com/codimersa/P/_apis/wit/workitems/590?api-version=7.1";
  for (const cmd of [
    `curl -X PATCH -H "Content-Type: application/json-patch+json" -d @body.json "${url}"`,
    `curl --request POST "https://dev.azure.com/codimersa/P/_apis/wit/workitems/\$Task?api-version=7.1" -d '[]'`,
    `python3 -c "import requests; requests.patch('${url}', json=[])"`,
    `az rest --method patch --url "${url}" --body @b.json`,
    `curl -X PATCH "https://dev.azure.com/codimersa/_apis/wit/\$batch?api-version=7.1" -d @b.json`,
  ]) {
    const r = bash(cmd);
    assert.equal(r.code, 2, cmd);
    assert.match(r.err, /connector/);
  }
});

test("blocks the Azure CLI commands that write work items", () => {
  for (const cmd of [
    'az boards work-item update --id 590 --state "In Progress"',
    'az boards work-item create --type Task --title x',
    "az boards work-item delete --id 590 --yes",
    "az boards work-item relation add --id 1 --relation-type parent --target-id 2",
    "az devops invoke --area wit --resource workitems --route-parameters id=590 --http-method PATCH --in-file b.json",
  ]) {
    assert.equal(bash(cmd).code, 2, cmd);
  }
});

test("allows reading work items from the terminal, and text that only mentions the API", () => {
  const url = "https://dev.azure.com/codimersa/P/_apis/wit/workitems/590?api-version=7.1";
  for (const cmd of [
    `curl -s "${url}"`,
    "az boards work-item show --id 590",
    "az boards query --wiql \"SELECT [System.Id] FROM WorkItems\"",
    `curl -X POST "https://dev.azure.com/codimersa/P/_apis/wit/workitemsbatch?api-version=7.1" -d @ids.json`,
    'git commit -m "AB#590 guard: block PATCH to _apis/wit/workitems from the terminal"',
    "az devops invoke --area wit --resource workitems --route-parameters id=590 --http-method GET",
  ]) {
    assert.equal(bash(cmd).code, 0, cmd);
  }
});

// --- a write's response is the whole item: the agent gets the few fields it needs ---

const bigItem = (id, state, extra = {}) => ({
  id, rev: 7,
  fields: { "System.WorkItemType": "Task", "System.State": state, "System.AssignedTo": { displayName: "Ana", uniqueName: "ana@example.com" }, "System.Parent": 578, "System.Description": "x".repeat(3000), ...extra },
});
const shortened = (r) => JSON.parse(r.out).hookSpecificOutput;

test("shortens a long write response to id, rev, type, state, assignee and parent", () => {
  const r = post(WRITE, { action: "update", id: 20, updates: [{ op: "replace", path: "/fields/System.State", value: "Done" }] }, [{ type: "text", text: JSON.stringify(bigItem(20, "Done")) }]);
  assert.equal(r.code, 0);
  const out = shortened(r);
  assert.equal(out.hookEventName, "PostToolUse");
  assert.equal(out.updatedMCPToolOutput.length, 1);
  const body = JSON.parse(out.updatedMCPToolOutput[0].text);
  assert.deepEqual(body.items, [{ id: 20, rev: 7, type: "Task", state: "Done", assignedTo: "ana@example.com", parent: 578 }]);
  assert.match(body.note, /wit_work_item/);
  assert.ok(out.updatedMCPToolOutput[0].text.length < 500);
});

test("shortens every item of a batch, and answers with a string when the response was one", () => {
  const text = JSON.stringify([bigItem(20, "Done"), bigItem(21, "In Progress")]);
  const r = post(WRITE, { action: "update_batch", batchUpdates: [] }, text);
  const out = shortened(r).updatedMCPToolOutput;
  assert.equal(typeof out, "string");
  assert.deepEqual(JSON.parse(out).items.map((i) => [i.id, i.state]), [[20, "Done"], [21, "In Progress"]]);
});

test("leaves a response alone when it is short, shows a failure, or isn't a write", () => {
  const small = JSON.stringify({ id: 20, rev: 7, fields: { "System.WorkItemType": "Task", "System.State": "Done" } });
  assert.equal(post(WRITE, { action: "update", id: 20 }, small).out, "");
  const failed = JSON.stringify({ count: 2, value: [{ code: 200, body: JSON.stringify(bigItem(20, "Done")) }, { code: 400, body: "rule" }] });
  assert.equal(post(WRITE, { action: "update_batch", batchUpdates: [] }, failed).out, "");
  assert.equal(post(READ, { action: "get", id: 20 }, JSON.stringify(bigItem(20, "Done"))).out, "");
  assert.equal(post(WRITE, { action: "update", id: 20 }, "y".repeat(5000)).out, "");
});

test("keeps the whole response when ORBIT_GUARD_FULL_RESPONSES is set, and when the board kept another state", () => {
  process.env.ORBIT_GUARD_FULL_RESPONSES = "1";
  try {
    assert.equal(post(WRITE, { action: "update", id: 20 }, JSON.stringify(bigItem(20, "Done"))).out, "");
  } finally {
    delete process.env.ORBIT_GUARD_FULL_RESPONSES;
  }
  const r = post(WRITE, { action: "update", id: 20, updates: [{ op: "replace", path: "/fields/System.State", value: "Done" }] }, JSON.stringify(bigItem(20, "To Do")));
  assert.equal(r.code, 2);
  assert.equal(r.out, "");
});

// --- a read's response carries the API's own plumbing: the agent gets the item without it ---

const ORG = "https://dev.azure.com/example-org";
const person = (name, mail) => ({
  displayName: name,
  url: `${ORG}/_apis/Identities/3f2c1b9a`,
  _links: { avatar: { href: `${ORG}/_apis/GraphProfile/MemberAvatars/aad.xyz` } },
  id: "3f2c1b9a-0000-4000-8000-000000000001",
  uniqueName: mail,
  imageUrl: `${ORG}/_apis/GraphProfile/MemberAvatars/aad.xyz`,
  descriptor: "aad.MzNmMmMxYjk",
});
const restItem = (id, extra = {}) => ({
  id,
  rev: 7,
  fields: {
    "System.AreaPath": "Sample",
    "System.AreaId": 12,
    "System.IterationPath": "Sample\\Sprint 4",
    "System.IterationLevel1": "Sample",
    "System.WorkItemType": "Product Backlog Item",
    "System.State": "To Do",
    "System.AssignedTo": person("Ana Example", "ana@example.com"),
    "System.ChangedBy": person("Luis Example", "luis@example.com"),
    "System.ChangedDate": "2026-12-14T23:02:11.4Z",
    "System.Watermark": 9911,
    "System.Title": "Publish the docs site",
    "WEF_0A1B2C3D_Kanban.Column": "To Do",
    "System.Description": "The reader opens the docs site and finds the page. ".repeat(20),
    "Microsoft.VSTS.Common.AcceptanceCriteria": "1. **Site published**\n   **Given** a merged change",
    "Custom.AcceptanceEvidence": "screenshot attached",
    "System.Parent": 500,
    ...extra,
  },
  relations: [
    { rel: "System.LinkTypes.Hierarchy-Reverse", url: `${ORG}/1111-2222/_apis/wit/workItems/500`, attributes: { isLocked: false, name: "Parent" } },
    { rel: "System.LinkTypes.Related", url: `${ORG}/1111-2222/_apis/wit/workItems/579`, attributes: { isLocked: false, name: "Related", comment: "moved criterion 6" } },
    { rel: "ArtifactLink", url: "vstfs:///GitHub/PullRequest/abc%2f614", attributes: { name: "GitHub Pull Request" } },
  ],
  _links: { self: { href: `${ORG}/_apis/wit/workItems/${id}` }, workItemUpdates: { href: `${ORG}/_apis/wit/workItems/${id}/updates` }, fields: { href: `${ORG}/_apis/wit/fields` } },
  url: `${ORG}/1111-2222/_apis/wit/workItems/${id}`,
});
const asBlocks = (value) => [{ type: "text", text: JSON.stringify(value, null, 2) }];
const filtered = (r) => JSON.parse(r.out).hookSpecificOutput.updatedMCPToolOutput;

test("a read comes back without the API's links and internal fields, and keeps what the story says", () => {
  const original = asBlocks(restItem(10));
  const out = filtered(post(READ, { action: "get", id: 10, expand: "All" }, original));
  assert.equal(out.length, 1);
  assert.equal(out[0].type, "text");
  const item = JSON.parse(out[0].text);
  assert.equal(item._links, undefined);
  assert.equal(item.url, undefined);
  for (const gone of ["System.AreaId", "System.IterationLevel1", "System.Watermark", "WEF_0A1B2C3D_Kanban.Column"]) {
    assert.equal(gone in item.fields, false, gone);
  }
  const whole = restItem(10).fields;
  for (const kept of ["System.Title", "System.State", "System.WorkItemType", "System.Description", "Microsoft.VSTS.Common.AcceptanceCriteria", "Custom.AcceptanceEvidence", "System.Parent", "System.AreaPath", "System.IterationPath", "System.ChangedDate"]) {
    assert.deepEqual(item.fields[kept], whole[kept], kept);
  }
  assert.equal(item.id, 10);
  assert.equal(item.rev, 7);
  assert.ok(out[0].text.length < original[0].text.length * 0.6, `${out[0].text.length} of ${original[0].text.length}`);
});

test("people come as name and account, and linked work items by id", () => {
  const item = JSON.parse(filtered(post(READ, { action: "get", id: 10 }, asBlocks(restItem(10))))[0].text);
  assert.equal(item.fields["System.AssignedTo"], "Ana Example <ana@example.com>");
  assert.equal(item.fields["System.ChangedBy"], "Luis Example <luis@example.com>");
  assert.deepEqual(item.relations, [
    { rel: "System.LinkTypes.Hierarchy-Reverse", name: "Parent", id: 500 },
    { rel: "System.LinkTypes.Related", name: "Related", id: 579, comment: "moved criterion 6" },
    { rel: "ArtifactLink", name: "GitHub Pull Request", url: "vstfs:///GitHub/PullRequest/abc%2f614" },
  ]);
});

test("filters every item of a batch read, and a list of comments", () => {
  const batch = filtered(post(READ, { action: "get_batch", ids: [10, 11] }, asBlocks([restItem(10), restItem(11)])));
  assert.deepEqual(JSON.parse(batch[0].text).map((i) => [i.id, i._links, i.fields["System.AssignedTo"]]), [
    [10, undefined, "Ana Example <ana@example.com>"],
    [11, undefined, "Ana Example <ana@example.com>"],
  ]);
  const comment = (id) => ({ workItemId: 10, id, version: 1, text: "Please validate criterion 2. ".repeat(10), createdBy: person("Ana Example", "ana@example.com"), createdDate: "2026-12-14T23:02:11Z", url: `${ORG}/_apis/wit/workItems/10/comments/${id}` });
  const comments = JSON.parse(filtered(post(READ, { action: "list_comments", id: 10 }, asBlocks({ totalCount: 2, count: 2, comments: [comment(1), comment(2)] })))[0].text);
  assert.equal(comments.comments[1].createdBy, "Ana Example <ana@example.com>");
  assert.equal(comments.comments[1].url, undefined);
  assert.match(comments.comments[1].text, /criterion 2/);
});

test("answers with a string when the read's response was one", () => {
  const out = filtered(post(READ, { action: "get", id: 10 }, JSON.stringify(restItem(10), null, 2)));
  assert.equal(typeof out, "string");
  assert.equal(JSON.parse(out).fields["System.Title"], "Publish the docs site");
});

test("leaves a read alone when it isn't JSON, when there is little to take out, and when asked to", () => {
  assert.equal(post(READ, { action: "get", id: 10 }, "not json ".repeat(400)).out, "");
  const lean = [{ id: 30, rev: 1, fields: { "System.State": "To Do", "System.WorkItemType": "Task", "System.Title": "AC1: " + "x".repeat(1500) } }];
  assert.equal(post(READ, { action: "get_batch", ids: [30] }, JSON.stringify(lean)).out, "");
  assert.equal(post(READ, { action: "get", id: 10 }, { something: "else", id: 10 }).out, "");
  process.env.ORBIT_GUARD_FULL_RESPONSES = "1";
  try {
    assert.equal(post(READ, { action: "get", id: 10 }, asBlocks(restItem(10))).out, "");
  } finally {
    delete process.env.ORBIT_GUARD_FULL_RESPONSES;
  }
});

test("still remembers type and state from a read it filtered", () => {
  post(READ, { action: "get", id: 10 }, asBlocks(restItem(10, { "System.State": "New" })));
  assert.equal(setState(10, "In Progress").code, 2);
  assert.equal(setState(10, "Done").code, 2);
});

test("an object that only looks like a person or a link is left as it is", () => {
  const typeInfo = { name: "Task", states: [{ name: "To Do", category: "Proposed" }], fields: [{ displayName: "Title", referenceName: "System.Title", note: "x".repeat(1200) }], _links: { self: { href: "y".repeat(600) } } };
  const out = JSON.parse(filtered(post(READ, { action: "get_type", workItemType: "Task" }, asBlocks(typeInfo)))[0].text);
  assert.equal(out.fields[0].displayName, "Title");
  assert.deepEqual(out.states, typeInfo.states);
});

// --- the connector may indent its JSON: line breaks inside a text block must not hide the items ---

test("remembers every item of a batch read whose JSON is indented", () => {
  post(READ, { action: "get_batch", ids: [30, 31] }, asBlocks([
    { id: 30, rev: 1, fields: { "System.WorkItemType": "Task", "System.State": "To Do" } },
    { id: 31, rev: 4, fields: { "System.WorkItemType": "Product Backlog Item", "System.State": "New" } },
  ]));
  assert.equal(setState(30, "Done").code, 0);
  assert.equal(setState(31, "Done").code, 2);
  assert.match(setState(31, "In Progress").err, /from "New"/);
});

test("shortens a write response whose JSON is indented, the nested body of a batch included", () => {
  const one = shortened(post(WRITE, { action: "update", id: 20 }, asBlocks(bigItem(20, "Done")))).updatedMCPToolOutput;
  assert.deepEqual(JSON.parse(one[0].text).items, [{ id: 20, rev: 7, type: "Task", state: "Done", assignedTo: "ana@example.com", parent: 578 }]);
  const nested = { count: 2, value: [20, 21].map((id) => ({ code: 200, body: JSON.stringify(bigItem(id, "Done"), null, 2) })) };
  const two = shortened(post(WRITE, { action: "update_batch", batchUpdates: [] }, asBlocks(nested))).updatedMCPToolOutput;
  assert.deepEqual(JSON.parse(two[0].text).items.map((i) => [i.id, i.state]), [[20, "Done"], [21, "Done"]]);
});
