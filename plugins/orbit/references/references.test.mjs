import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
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

test("the example config has the security keys, off by default", () => {
  const c = JSON.parse(readFileSync(join(HERE, "config-example.json"), "utf8"));
  assert.equal(c.security, "");
  assert.equal(c.asvsLevel, 2);
  assert.equal(c.securityReview, "");
});

test("setup declares the OWASP security skills at the commit the CLI pins", async () => {
  const { SECURITY_GUIDES } = await import("../../../cli/codimersa-ia.mjs");
  const skill = readFileSync(join(PLUGIN, "skills", "setup", "SKILL.md"), "utf8");
  assert.match(skill, /`security`/);
  assert.ok(skill.includes(`"repo": "${SECURITY_GUIDES.repo}"`), "the marketplace repo");
  assert.ok(skill.includes(`"ref": "${SECURITY_GUIDES.ref}"`), "the same commit as the CLI");
  assert.ok(skill.includes(`"${SECURITY_GUIDES.plugin}": true`), "the plugin's install id");
  assert.match(skill, /orbit-security\.yml/, "the security check");
});

test("setup blocks the same parts of the OWASP plugin as the CLI", async () => {
  const { SECURITY_GUIDES } = await import("../../../cli/codimersa-ia.mjs");
  const skill = readFileSync(join(PLUGIN, "skills", "setup", "SKILL.md"), "utf8");
  assert.ok(SECURITY_GUIDES.deny.length > 0, "the CLI's list");
  for (const rule of SECURITY_GUIDES.deny) assert.ok(skill.includes(`"${rule}"`), rule);
});

test("create-epic and take-task use the security skills only when the repo's config says owasp", () => {
  const read = (name) => readFileSync(join(PLUGIN, "skills", name, "SKILL.md"), "utf8");
  for (const name of ["create-epic", "take-task"]) assert.match(read(name), /`security` is `owasp`/, name);
  assert.match(read("create-epic"), /`prd-securability-enhancement`/);
  assert.match(read("take-task"), /`security-guidance`/);
  assert.match(read("take-task"), /`code-review-security`/);
});

test("setup says what else the OWASP plugin brings before the team decides, and take-task names the skills the flow never uses", () => {
  const line = (name, start) => readFileSync(join(PLUGIN, "skills", name, "SKILL.md"), "utf8").split("\n").find((l) => l.startsWith(start));
  const unused = ["secrets-scan", "api-security-review", "securability-engineering"];
  const ask = line("setup", "12. **Security guides**");
  assert.ok(ask, "setup's question about the security guides");
  assert.match(ask, /Before they answer/, "the costs come before the answer");
  for (const s of unused) assert.ok(ask.includes(`\`${s}\``), `setup names ${s}`);
  const never = line("take-task", "- **Three skills this flow never uses:**");
  assert.ok(never, "take-task's list of the skills it never uses");
  for (const s of unused) assert.ok(never.includes(`\`${s}\``), `take-task names ${s}`);
});

test("setup declares Trail of Bits' differential review at the commit the CLI pins, and says what approving it allows", async () => {
  const { SECURITY_REVIEW } = await import("../../../cli/codimersa-ia.mjs");
  const skill = readFileSync(join(PLUGIN, "skills", "setup", "SKILL.md"), "utf8");
  assert.ok(skill.includes(`"repo": "${SECURITY_REVIEW.repo}"`), "the marketplace repo");
  assert.ok(skill.includes(`"ref": "${SECURITY_REVIEW.ref}"`), "the same commit as the CLI");
  assert.ok(skill.includes(`"${SECURITY_REVIEW.plugin}": true`), "the plugin's install id");
  const ask = skill.split("\n").find((l) => l.startsWith("13. **Deep security review** (`securityReview`)"));
  assert.ok(ask, "setup's question about the deep review");
  assert.match(ask, /Before they answer/, "the costs come before the answer");
  assert.match(ask, /without asking/, "what approving the skill allows");
  assert.match(ask, /smart.contract/i, "where its examples come from");
});

test("take-task adds the deep review only for a high-risk story of a repo that asked for it, and keeps its report out of git", () => {
  const skill = readFileSync(join(PLUGIN, "skills", "take-task", "SKILL.md"), "utf8");
  const pr = skill.slice(skill.indexOf("## 5. Open the pull request"), skill.indexOf("## 6. After the merge"));
  assert.match(pr, /`securityReview` is `trailofbits`/);
  assert.match(pr, /high.risk/i);
  assert.match(pr, /`differential-review`/);
  assert.match(pr, /`\.orbit\/security\/`/, "where its report goes");
  assert.match(pr, /never check out/i, "it reads the base without leaving the branch");
});

test("security-review reads only, uses the reviews the repo has, and files what it finds as drafts for the PO", () => {
  const skill = readFileSync(join(PLUGIN, "skills", "security-review", "SKILL.md"), "utf8");
  assert.match(skill, /^name: security-review$/m);
  assert.match(skill, /^description: .{80,}$/m);
  assert.match(skill, /`differential-review`/);
  assert.match(skill, /`code-review-security`/);
  assert.match(skill, /\*\*Read only\.\*\*/, "a fixed rule");
  assert.match(skill, /never check out/i);
  assert.match(skill, /`\.orbit\/security\/`/, "where the report goes");
  assert.match(skill, /`draft`/, "work items wait for the PO");
  assert.match(skill, /`orbit; security`/, "the tags that find them again");
  assert.doesNotMatch(skill, /`secrets-scan`[^.]*\binvoke\b/i);
});

test("both READMEs list the security-review command", () => {
  for (const file of [join(PLUGIN, "..", "..", "README.md"), join(PLUGIN, "README.md")]) assert.match(readFileSync(file, "utf8"), /`\/orbit:security-review/, file);
});

test("take-task looks for secrets before the first push and reports security in the pull request", () => {
  const skill = readFileSync(join(PLUGIN, "skills", "take-task", "SKILL.md"), "utf8");
  const pr = skill.slice(skill.indexOf("## 5. Open the pull request"), skill.indexOf("## 6. After the merge"));
  assert.match(pr, /gitleaks/);
  assert.match(pr, /before (the first|any) push/i);
  assert.match(pr, /^\s+- Security:/m, "a line of the PR description");
});

// ---- the security check (references/orbit-security.yml) ----
const security = () => readFileSync(join(HERE, "orbit-security.yml"), "utf8");
// The script of one step, as bash would get it: the block under `run: |`, without its indentation.
function stepScript(workflow, stepName) {
  const lines = workflow.split("\n");
  const at = lines.findIndex((l) => l.trim() === `- name: ${stepName}`);
  assert.notEqual(at, -1, `step "${stepName}"`);
  const run = lines.findIndex((l, i) => i > at && /^\s+run: \|$/.test(l));
  const indent = lines[run].match(/^\s*/)[0].length;
  const body = [];
  for (const l of lines.slice(run + 1)) {
    if (l.trim() !== "" && l.match(/^\s*/)[0].length <= indent) break;
    body.push(l.slice(indent + 2));
  }
  return body.join("\n");
}

test("the security check pins everything it runs, reads only, and starts by warning", () => {
  const y = security();
  const uses = [...y.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)].map((m) => m[1]);
  assert.ok(uses.length > 0);
  for (const u of uses) assert.match(u, /@[0-9a-f]{40}$/, `${u} is pinned to a commit`);
  const images = [...y.matchAll(/\b(ghcr\.io|docker\.io)\/\S+/g)].map((m) => m[0]);
  assert.equal(images.length, 3, "gitleaks, osv-scanner and semgrep");
  for (const i of images) assert.match(i, /@sha256:[0-9a-f]{64}$/, `${i} is pinned to a digest`);
  assert.match(y, /^permissions:\n  contents: read\n(?!  \S)/m, "nothing but read access");
  assert.match(y, /^  BLOCK: "false"$/m);
  assert.match(y, /persist-credentials: false/);
  for (const name of ["Secrets in the new commits", "Known vulnerabilities in the dependencies", "Risky code in the changed files", "Verdict"]) {
    assert.doesNotMatch(stepScript(y, name), /\$\{\{/, `${name}: values reach the script through env, never pasted into it`);
  }
});

test("the security check's verdict warns by default, fails only when BLOCK is true, and never passes a scanner that didn't run", { skip: spawnSync("bash", ["--version"]).status !== 0 && "needs bash" }, () => {
  const script = stepScript(security(), "Verdict");
  const verdict = (env) => {
    const dir = mkdtempSync(join(tmpdir(), "sec-"));
    const r = spawnSync("bash", ["-c", script], { encoding: "utf8", env: { PATH: process.env.PATH, GITHUB_STEP_SUMMARY: join(dir, "summary.md"), SECRETS: "clean", DEPENDENCIES: "clean", CODE: "clean", BLOCK: "false", ...env } });
    return { code: r.status, out: r.stdout + r.stderr, summary: existsSync(join(dir, "summary.md")) ? readFileSync(join(dir, "summary.md"), "utf8") : "" };
  };

  const clean = verdict({});
  assert.equal(clean.code, 0);
  assert.doesNotMatch(clean.out, /::(warning|error)::/);
  assert.match(clean.summary, /Secrets/);

  const warned = verdict({ SECRETS: "found" });
  assert.equal(warned.code, 0, "a finding doesn't fail the check until the team says so");
  assert.match(warned.out, /::warning::.*[Ss]ecret/);

  const blocked = verdict({ DEPENDENCIES: "found", BLOCK: "true" });
  assert.equal(blocked.code, 1);
  assert.match(blocked.out, /::error::.*dependenc/i);

  const skipped = verdict({ DEPENDENCIES: "skipped", CODE: "skipped", BLOCK: "true" });
  assert.equal(skipped.code, 0, "nothing to scan isn't a finding");
  assert.doesNotMatch(skipped.out, /::(warning|error)::/);

  const broken = verdict({ CODE: "error" });
  assert.equal(broken.code, 0);
  assert.match(broken.out, /::warning::.*didn't run/);
  assert.equal(verdict({ CODE: "error", BLOCK: "true" }).code, 1, "a scanner that didn't run doesn't open the gate");
  assert.equal(verdict({ CODE: "" }).code === 0 && /::warning::.*didn't run/.test(verdict({ CODE: "" }).out), true, "a step that gave no result counts as not run");
});

// The repo's own documents, in Spanish, for the people who use the flow.
const ROOT = join(PLUGIN, "..", "..");
const sectionOf = (text, heading) => {
  const start = text.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `no section "${heading}"`);
  const next = text.indexOf("\n## ", start + 1);
  return text.slice(start, next === -1 ? undefined : next);
};
const flowDiagram = () => readFileSync(join(ROOT, "docs", "flujo.md"), "utf8").match(/```mermaid\n([\s\S]*?)```/)[1];

test("the README's steps to add a repo say that security is decided there, and how", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  const steps = sectionOf(readme, "Sumar un repo");
  assert.match(steps, /`orbit-security`/);
  assert.match(steps, /`--security owasp`/);
  assert.match(steps, /`--security-review trailofbits`/);
  assert.match(steps, /\]\(#seguridad\)/);
  assert.match(readme, /^## Seguridad$/m, "the link needs its section");
});

test("the flow diagram puts security between the code and the pull request, and shows the review of existing code", () => {
  const diagram = flowDiagram();
  assert.match(diagram, /^\s+SEC\[".*secretos.*"\]$/m);
  assert.match(diagram, /--> I --> SEC --> J -->/);
  assert.doesNotMatch(diagram, /\bI --> J\b/);
  assert.match(diagram, /^\s+J\[".*Security.*"\]$/m);
  assert.match(diagram, /^\s+SR\["\/orbit:security-review.*"\]$/m);
  assert.match(diagram, /^\s+SR -\. ".*" \.-> E$/m);
});

test("the flow document says what each security step does and sends the reader to the README for the rest", () => {
  const text = sectionOf(readFileSync(join(ROOT, "docs", "flujo.md"), "utf8"), "Dónde entra la seguridad");
  assert.match(text, /`take-task`/);
  assert.match(text, /`orbit-security`/);
  assert.match(text, /`\/orbit:security-review`/);
  assert.match(text, /`create-epic`/);
  assert.match(text, /\]\(\.\.\/README\.md#seguridad\)/);
});

test("every arrow in the flow diagram joins boxes the diagram declares", () => {
  const diagram = flowDiagram();
  const declared = new Set([...diagram.matchAll(/^\s+([A-Z][A-Z0-9]*)(?:\[|\{|\()/gm)].map((m) => m[1]));
  const arrows = diagram.split("\n").filter((line) => /-->|\.->/.test(line));
  assert.ok(arrows.length > 10, "the diagram lost its arrows");
  for (const line of arrows) {
    const ids = line.replace(/"[^"]*"/g, "").split(/-->|-\.|\.->|--/).map((s) => s.trim()).filter(Boolean);
    for (const id of ids) assert.ok(declared.has(id), `"${id}" isn't declared: ${line.trim()}`);
  }
});

// The code graph (Graphify). These rules come from a trial on a real repo: a bare name made
// `graphify affected` pick another node and answer "No affected nodes found" with exit code 0,
// and a vendored library was a third of the graph and all of its ten most connected nodes.
const skillText = (name) => readFileSync(join(PLUGIN, "skills", name, "SKILL.md"), "utf8");

test("take-task names a function with its file when it asks the graph about it, never by a bare name", () => {
  const skill = skillText("take-task");
  assert.doesNotMatch(skill, /graphify (affected|explain) "<name>"/);
  assert.equal((skill.match(/graphify affected "<path>::<name>"/g) ?? []).length, 2, "before planning and before the pull request");
  assert.match(skill, /graphify explain "<path>::<name>"/);
  assert.match(skill, /Never a bare name/);
  assert.match(skill, /`Affected nodes for <node>`/);
});

test("take-task doesn't take an empty answer from the graph as proof that nothing calls the code", () => {
  assert.match(skillText("take-task"), /`No affected nodes found`[^\n]*`git grep/);
});

test("take-task takes the functions it changed from the diff before the pull request", () => {
  const item = skillText("take-task").split("\n").find((line) => /If you used the code graph in step 3/.test(line));
  assert.match(item, /`git diff <baseBranch>\.\.\.HEAD`/);
  assert.match(item, /as in step 3/);
});

test("setup keeps third-party code copied into the repo out of the code graph, with the tech lead's word", () => {
  const step = sectionOf(skillText("setup"), "4b. Code graph");
  assert.match(step, /vendor\|vendored\|third_party/);
  assert.match(step, /add to `\.graphifyignore` the ones they confirm/);
  assert.match(step, /`graphify god-nodes --top 10 --json`/);
});

test("setup's report says whether the graph's hubs are the repo's own code", () => {
  const row = skillText("setup").split("\n").find((line) => line.startsWith("| Code graph (optional)"));
  assert.match(row, /god-nodes/);
});

test("every skill that refreshes the graph rebuilds it when .graphifyignore changed", () => {
  for (const name of ["take-task", "create-epic", "map", "setup"]) {
    assert.match(skillText(name), /`graphify update \. --force` when `\.graphifyignore` is newer than the graph/, name);
  }
});

test("create-epic and map don't pass third-party hubs on as the repo's own modules", () => {
  for (const name of ["create-epic", "map"]) {
    const lines = skillText(name).split("\n").filter((line) => /graphify god-nodes/.test(line));
    assert.ok(lines.some((line) => /third-party/.test(line)), name);
  }
});

// Graphify reads some languages (Terraform, SQL) only with an optional extra. Without it those
// files aren't in the graph, and the only sign is a warning among the lines of the build: on a
// real repo, 438 infrastructure files were missing and nobody had noticed.
const unreadFiles = /contributed nothing to the graph because a dependency is missing/;

test("setup reads Graphify's warning about the files it couldn't read and says how to add the extra", () => {
  const paragraph = sectionOf(skillText("setup"), "4b. Code graph").split("\n").find((line) => unreadFiles.test(line)) ?? "";
  assert.match(paragraph, /`uv tool install "graphifyy\[<extra>\]"`/);
  assert.match(paragraph, /`graphify update \. --force`/);
  assert.match(paragraph, /every extra/, "one command with all of them: uv keeps the list the last command named");
});

test("setup doesn't install a Graphify extra on its own", () => {
  const paragraph = sectionOf(skillText("setup"), "4b. Code graph").split("\n").find((line) => unreadFiles.test(line)) ?? "";
  assert.match(paragraph, /Don't install it yourself/);
});

test("setup's report says which files the graph leaves out for a missing extra", () => {
  const row = skillText("setup").split("\n").find((line) => line.startsWith("| Code graph (optional)"));
  assert.match(row, /extra/);
});

test("the plugin's README says that some languages need a Graphify extra", () => {
  assert.match(readFileSync(join(PLUGIN, "README.md"), "utf8"), /graphifyy\[terraform\]/);
});

// A story is built in its own git worktree. take-task asks every time, because a dev forgets to
// open the session in one, and the main checkout then carries the story mixed with whatever else
// is there. Step 3 used to leave it to the dev tool, as an option.
const takeIt = () => sectionOf(skillText("take-task"), "3. Take it");

test("take-task asks for a new worktree every time, before it creates the branch", () => {
  const step = takeIt();
  assert.match(step, /\*\*Workspace: one worktree per story\.\*\*/);
  assert.match(step, /"Create a new worktree for AB#<id>\? \(recommended\)"/);
  assert.match(step, /even when the dev didn't mention one/);
  assert.ok(step.indexOf("Workspace: one worktree per story") < step.indexOf("Create the branch"), "the worktree comes before the branch");
});

test("take-task doesn't ask when the session is already in a worktree, and goes back to the one the story has", () => {
  const step = takeIt();
  assert.match(step, /`git rev-parse --git-dir`[^\n]*`git rev-parse --git-common-dir`/);
  assert.match(step, /Never create one inside another/);
  assert.match(step, /`git worktree list --porcelain`/);
});

test("take-task lets the dev say no to the worktree, and then looks at what the checkout already carries", () => {
  const no = takeIt().split("\n").find((line) => /\*\*No\*\*/.test(line)) ?? "";
  assert.match(no, /`git status --short`/);
  assert.match(no, /only with the dev's "yes"/);
});

test("take-task brings into a new worktree the dev's own Orbit file, and copies no other ignored file on its own", () => {
  const step = takeIt();
  assert.match(step, /copy `\.claude\/orbit\.local\.json`/i);
  assert.match(step, /don't copy them on your own/);
});

test("take-task doesn't create a worktree when the flow's config isn't on the base branch", () => {
  assert.match(takeIt(), /`git cat-file -e origin\/<baseBranch>:\.claude\/orbit\.json`/);
});

test("take-task settles the worktree itself: the dev tool doesn't ask again, and the merge ends it", () => {
  const skill = skillText("take-task");
  assert.doesNotMatch(skill, /`using-git-worktrees`: optional/);
  assert.match(sectionOf(skill, "4. Plan and implement"), /don't ask about a worktree again/);
  assert.match(sectionOf(skill, "6. After the merge"), /worktree/);
});

test("take-task resumes a story in the worktree it already has", () => {
  const row = skillText("take-task").split("\n").find((line) => line.startsWith("| `inProgress`, assigned to you")) ?? "";
  assert.match(row, /worktree/);
});

// What the skills say about themselves. Reading all eleven line by line (December 2026) found
// statements their own files, or the plugin's code, contradicted, and a step that delegated
// whatever the story's size.
const lineOf = (name, pattern) => skillText(name).split("\n").find((line) => pattern.test(line)) ?? "";

test("take-task names the rules the guard enforces instead of pointing at the lines above it", () => {
  const line = lineOf("take-task", /guard hook enforces/);
  assert.doesNotMatch(line, /rules above/, "rules were added in between: the two above are no longer those");
  assert.match(line, /enforces the state and `AB#` rules/);
});

test("take-task chooses between subagents and inline by the plan, not by default", () => {
  const step = lineOf("take-task", /`subagent-driven-development`/);
  assert.doesNotMatch(step, /\(default\)/);
  assert.match(step, /`subagent-driven-development` when it has several tasks with clean boundaries/);
  assert.match(step, /`executing-plans` \(inline\) for a small story/);
  assert.match(step, /Say in one line which one and why/);
  assert.match(step, /`test-driven-development` in every task/);
  assert.match(step, /`ub-mode`/, "a subagent's brief still names the discipline");
});

test("take-task says once how to hand the Task batches to a subagent, with one list of fields to read back", () => {
  const lines = skillText("take-task").split("\n");
  const handOff = lines.filter((line) => /subagent/.test(line) && /hand (it|each move|these batches)/.test(line));
  assert.equal(handOff.length, 1, "two bullets said it, with different fields and figures");
  assert.match(handOff[0], /When subagents are available, hand these batches to a small, cheap one/);
  assert.match(handOff[0], /read them back/);
  const readBack = lines.filter((line) => /`get_batch`/.test(line) && /System\.State/.test(line));
  assert.equal(readBack.length, 1);
  assert.match(readBack[0], /\["System\.State", "System\.AssignedTo", "System\.WorkItemType"\]/, "the type is what tells the guard they are Tasks");
});

test("context says what the report of a status run leaves out, so a missing key isn't read as a missing map", () => {
  const line = lineOf("context", /^With `status`, add `--status`/);
  for (const key of ["reference", "contract", "failed", "attachments", "ideaState"]) assert.match(line, new RegExp("`" + key + "`"));
  assert.match(line, /doesn't mean there is no map/);
  assert.match(line, /`INDEX\.md`/);
});

test("check-docs doesn't announce a number of report sections other than the ones it lists", () => {
  const lines = skillText("check-docs").split("\n");
  const at = lines.findIndex((line) => /^Then .*short sections/.test(line));
  assert.notEqual(at, -1, "the line that introduces the sections");
  let listed = 0;
  while (lines[at + 2 + listed]?.startsWith("- **")) listed++;
  assert.ok(listed > 0, "the sections follow it");
  const said = lines[at].match(/\b(two|three|four|five)\b/)?.[1];
  assert.equal(said ? { two: 2, three: 3, four: 4, five: 5 }[said] : listed, listed);
});

test("setup points to the Boards guide where a person in another repo can open it", () => {
  const line = lineOf("setup", /azure-boards-github-setup/);
  assert.match(line, /https:\/\/github\.com\/Codimersa\/orbit\/blob\/main\/docs\/azure-boards-github-setup\.md/);
  assert.ok(existsSync(join(ROOT, "docs", "azure-boards-github-setup.md")), "the link needs its file");
});

test("setup names every install it makes with the person's \"yes\"", () => {
  const line = lineOf("setup", /Don't install anything unless the user asks/);
  assert.doesNotMatch(line, /the one exception/);
  assert.match(line, /BMAD for the `po` role/);
  assert.match(line, /`ub-mode`'s quality tools for a dev \(section "Dev", item 3\)/);
});
