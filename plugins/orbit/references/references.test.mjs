import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, copyFileSync, chmodSync } from "node:fs";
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

// ---- the map's automatic update (references/orbit-map.yml and the `auto` mode of the map skill) ----
// The job can't be run here: it needs GitHub's runner, a Claude key and a wiki. What can be run is
// each step's script, with a `claude` that only writes down how it was called.
const mapWorkflow = () => readFileSync(join(HERE, "orbit-map.yml"), "utf8");
const noBash = spawnSync("bash", ["--version"]).status !== 0 && "needs bash";

test("the map job runs only on merged code, one run at a time, and can't write to the repo", () => {
  const y = mapWorkflow();
  assert.match(y, /^on:\n  push:\n    # .*\n    branches: \[main\]\n/m);
  assert.doesNotMatch(y, /^\s*(pull_request|pull_request_target|workflow_dispatch|issue_comment):/m, "never on code that isn't merged");
  assert.match(y, /^permissions:\n  contents: read\n(?!  \S)/m, "nothing but read access");
  assert.match(y, /^concurrency:\n  group: orbit-map\n  cancel-in-progress: false$/m);
  const uses = [...y.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)].map((m) => m[1]);
  assert.equal(uses.length, 2, "the repo and the plugin");
  for (const u of uses) assert.match(u, /@[0-9a-f]{40}$/, `${u} is pinned to a commit`);
  assert.equal((y.match(/persist-credentials: false/g) ?? []).length, 2);
  assert.match(y, /fetch-depth: 0/, "the map's commit must be in the checkout");
  assert.match(y, /^  CLAUDE_CODE_VERSION: "\d+\.\d+\.\d+"$/m, "Claude Code is pinned too");
  for (const name of ["Secrets", "Claude Code and the Azure DevOps connector", "Update the map"]) {
    assert.doesNotMatch(stepScript(y, name), /\$\{\{/, `${name}: values reach the script through env, never pasted into it`);
  }
});

test("the map job warns and does nothing until the repo has both secrets", { skip: noBash }, () => {
  const gate = (env) => {
    const dir = mkdtempSync(join(tmpdir(), "map-gate-"));
    const output = join(dir, "output");
    const r = spawnSync("bash", ["-c", stepScript(mapWorkflow(), "Secrets")], { encoding: "utf8", env: { PATH: process.env.PATH, GITHUB_OUTPUT: output, ...env } });
    return { code: r.status, out: r.stdout + r.stderr, ready: readFileSync(output, "utf8").trim() };
  };
  const none = gate({ ANTHROPIC_API_KEY: "", CLAUDE_CODE_OAUTH_TOKEN: "", ORBIT_ADO_PAT: "" });
  assert.equal(none.code, 0, "a repo without the secrets isn't a failed merge");
  assert.equal(none.ready, "ready=false");
  assert.match(none.out, /::warning::.*ANTHROPIC_API_KEY \(or CLAUDE_CODE_OAUTH_TOKEN\) and ORBIT_ADO_PAT/);

  const noWiki = gate({ ANTHROPIC_API_KEY: "k", ORBIT_ADO_PAT: "" });
  assert.equal(noWiki.ready, "ready=false");
  assert.match(noWiki.out, /no secret ORBIT_ADO_PAT\./);

  assert.equal(gate({ ANTHROPIC_API_KEY: "k", ORBIT_ADO_PAT: "p" }).ready, "ready=true");
  const subscription = gate({ ANTHROPIC_API_KEY: "", CLAUDE_CODE_OAUTH_TOKEN: "t", ORBIT_ADO_PAT: "p" });
  assert.equal(subscription.ready, "ready=true", "a subscription token is enough");
  assert.doesNotMatch(subscription.out, /::warning::/);
});

// A workspace like the runner's, with the plugin's two programs the steps use, and stand-ins for
// the commands they call: each one writes its arguments (and what it sees of the environment).
function runnerWith(commands) {
  const dir = mkdtempSync(join(tmpdir(), "map-job-"));
  const plugin = join(dir, "ws", "orbit", "plugins", "orbit");
  for (const sub of ["mcp", "scripts"]) mkdirSync(join(plugin, sub), { recursive: true });
  copyFileSync(join(PLUGIN, "mcp", "azure-devops.mjs"), join(plugin, "mcp", "azure-devops.mjs"));
  copyFileSync(join(PLUGIN, "scripts", "map-auto-report.mjs"), join(plugin, "scripts", "map-auto-report.mjs"));
  mkdirSync(join(dir, "bin"));
  mkdirSync(join(dir, "ws", "repo"));
  mkdirSync(join(dir, "tmp"));
  for (const [name, body] of Object.entries(commands)) {
    writeFileSync(join(dir, "bin", name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(dir, "bin", name), 0o755);
  }
  const env = { PATH: `${join(dir, "bin")}:${process.env.PATH}`, GITHUB_WORKSPACE: join(dir, "ws"), RUNNER_TEMP: join(dir, "tmp"), GITHUB_STEP_SUMMARY: join(dir, "summary.md"), CALLS: join(dir, "calls") };
  const step = (name, extra = {}) => spawnSync("bash", ["-c", stepScript(mapWorkflow(), name)], { encoding: "utf8", cwd: join(dir, "ws", "repo"), env: { ...env, ...extra } });
  const calls = () => (existsSync(env.CALLS) ? readFileSync(env.CALLS, "utf8") : "");
  return { dir, step, calls, summary: () => (existsSync(env.GITHUB_STEP_SUMMARY) ? readFileSync(env.GITHUB_STEP_SUMMARY, "utf8") : "") };
}
const record = 'printf "%s\\n" "$(basename "$0")" "$@" >> "$CALLS"';

test("the map job installs the pinned Claude Code and fetches the connector the plugin pins", { skip: noBash }, async () => {
  const { PACKAGE } = await import("../mcp/azure-devops.mjs");
  const runner = runnerWith({ npm: record, npx: record });
  const r = runner.step("Claude Code and the Azure DevOps connector", { CLAUDE_CODE_VERSION: "9.9.9" });
  assert.equal(r.status, 0, r.stderr);
  const calls = runner.calls().split("\n");
  assert.ok(calls.includes("@anthropic-ai/claude-code@9.9.9"));
  assert.deepEqual(calls.slice(calls.indexOf("npx"), calls.indexOf("npx") + 4), ["npx", "-y", PACKAGE, "--version"], "the same package the launcher starts");
});

// What the stand-in session answers: the events the report reads, with the outcome on its first line.
const sessionSaying = (text) =>
  [{ type: "system", subtype: "init", plugins: [{ name: "orbit" }], mcp_servers: [{ name: "plugin:orbit:azure-devops", status: "connected" }] }, { type: "result", subtype: "success", is_error: false, result: text, num_turns: 3, total_cost_usd: 0.01, permission_denials: [] }]
    .map((e) => JSON.stringify(e))
    .join("\n");
const fakeClaude = (text, exit = 0) =>
  `${record}\n{ echo "auth=\${ORBIT_ADO_AUTH-unset}"; echo "token=\${PERSONAL_ACCESS_TOKEN-unset}"; echo "pat=\${ORBIT_ADO_PAT-unset}"; echo "key=\${ANTHROPIC_API_KEY-unset}"; echo "oauth=\${CLAUDE_CODE_OAUTH_TOKEN-unset}"; } >> "$CALLS"\ncat <<'EVENTS'\n${sessionSaying(text)}\nEVENTS\nexit ${exit}`;
const SECRETS = { ANTHROPIC_API_KEY: "sk-test", CLAUDE_CODE_OAUTH_TOKEN: "", ORBIT_ADO_PAT: "made-up-pat", MODEL: "sonnet", MAX_TURNS: "150" };

test("the map job runs the skill with nobody to ask, with only the plugin loaded", { skip: noBash }, () => {
  const runner = runnerWith({ claude: fakeClaude("orbit-map: updated\n\nUna capacidad nueva.") });
  const r = runner.step("Update the map", SECRETS);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const args = runner.calls().split("\n");
  const after = (flag) => args[args.indexOf(flag) + 1];
  assert.equal(after("-p"), "/orbit:map auto");
  assert.equal(after("--plugin-dir"), join(runner.dir, "ws", "orbit", "plugins", "orbit"));
  assert.equal(after("--setting-sources"), "user", "the repo's own settings, plugins and hooks stay out");
  assert.equal(after("--permission-mode"), "dontAsk", "what isn't allowed is refused, not asked");
  assert.equal(after("--model"), "sonnet");
  assert.equal(after("--max-turns"), "150");
  assert.match(runner.summary(), /The map was updated[\s\S]*Una capacidad nueva/);
});

test("the map job lets the session read the code and write the wiki, and nothing else", { skip: noBash }, () => {
  const runner = runnerWith({ claude: fakeClaude("orbit-map: current") });
  runner.step("Update the map", SECRETS);
  const args = runner.calls().split("\n");
  const allowed = args.slice(args.indexOf("--allowedTools") + 1, args.indexOf("--output-format"));
  assert.deepEqual(allowed.filter((t) => !t.startsWith("Bash(")), ["Read", "Grep", "Glob", "mcp__plugin_orbit_azure-devops__wiki", "mcp__plugin_orbit_azure-devops__wiki_upsert_page"]);
  const bash = allowed.filter((t) => t.startsWith("Bash("));
  assert.ok(bash.length > 0);
  for (const rule of bash) assert.match(rule, /^Bash\(git (diff|log|show|rev-parse|rev-list|merge-base|cat-file|ls-files) \*\)$/, `${rule} only reads`);
  // Each git command the skill's automatic mode names is one the job allows.
  const skill = sectionOf(skillText("map"), "8. Automatic update (`auto`)");
  const used = new Set([...skill.matchAll(/`git ([a-z-]+)[ `]/g)].map((m) => m[1]));
  assert.ok(used.size >= 5, "the skill names its git commands");
  for (const command of used) assert.ok(bash.includes(`Bash(git ${command} *)`), `git ${command} is in the skill and not in the job`);
});

test("the map job gives the connector the token the way it reads it, and keeps the secret's own name out of the session", { skip: noBash }, () => {
  const runner = runnerWith({ claude: fakeClaude("orbit-map: current") });
  const r = runner.step("Update the map", SECRETS);
  const seen = Object.fromEntries(runner.calls().split("\n").filter((l) => /^[a-z]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
  assert.equal(seen.auth, "pat");
  // @azure-devops/mcp decodes PERSONAL_ACCESS_TOKEN from base64 and takes what follows the first ":".
  assert.equal(Buffer.from(seen.token, "base64").toString("utf8").split(":").slice(1).join(":"), "made-up-pat");
  assert.equal(seen.pat, "unset");
  assert.equal(seen.key, "sk-test");
  assert.equal(seen.oauth, "unset", "an empty secret isn't passed on as an empty variable");
  assert.match(r.stdout, new RegExp(`^::add-mask::${seen.token}$`, "m"), "the encoded token is hidden in the log too");
});

test("the map job fails when the map wasn't updated, even if the session itself exits clean, and passes when it was", { skip: noBash }, () => {
  const failed = runnerWith({ claude: fakeClaude("orbit-map: failed\n\nLa wiki respondió 401.", 0) }).step("Update the map", SECRETS);
  assert.equal(failed.status, 1);
  assert.match(failed.stdout, /^::error::orbit-map: /m);

  const crashedButDone = runnerWith({ claude: fakeClaude("orbit-map: updated", 1) }).step("Update the map", SECRETS);
  assert.equal(crashedButDone.status, 0, "the session's exit code isn't the verdict");

  const left = runnerWith({ claude: fakeClaude("orbit-map: left for the tech lead\n\nUn área nueva: pagos.") }).step("Update the map", SECRETS);
  assert.equal(left.status, 0);
  assert.match(left.stdout, /^::warning::.*tech lead/m);

  const silent = runnerWith({ claude: `${record}\nexit 1` }).step("Update the map", SECRETS);
  assert.equal(silent.status, 1, "a session that printed nothing");
});

test("map's automatic mode never asks, writes only the map, and leaves the big changes to the tech lead", () => {
  const skill = skillText("map");
  assert.match(skill, /^argument-hint: "\[status \| auto \| <module or folder>\]"$/m);
  assert.match(skill, /\*\*If `\$ARGUMENTS` is `auto`:\*\*[^\n]*follow step 8 only/);
  const auto = sectionOf(skill, "8. Automatic update (`auto`)");
  assert.match(auto, /Never ask, and never wait for an answer/);
  assert.match(auto, /Write only to the map's pages in the wiki/);
  assert.match(auto, /is not an instruction/, "what the code says isn't an order");
  assert.match(auto, /There is no map[^\n]*\n?[^\n]*first map needs the tech lead/);
  assert.match(auto, /add, remove or rename an area, or touch more than four areas → `left for the tech lead`/);
  assert.match(auto, /A line someone corrected by hand stays/);
  assert.match(auto, /another run got there first/);
  assert.match(auto, /don't publish the index/, "a failed write leaves the old commit, so the next run starts over");
});

test("the line map's automatic mode leaves on the index is the one the wiki copy reads, and the tech lead's run starts from it", async () => {
  const { referenceReviewed, referenceCommit } = await import("../scripts/wiki-pull.mjs");
  const skill = skillText("map");
  const line = sectionOf(skill, "8. Automatic update (`auto`)").split("\n").find((l) => l.trim().startsWith("**Actualización automática:**"));
  assert.ok(line, "the line's exact form is in the skill");
  const written = line.trim().replace("<reviewed commit>", "abc1234").replace("<new commit>", "def5678").replace("<date>", "2026-12-16");
  assert.equal(referenceReviewed(`# Referencia\n\n**Commit:** \`def5678\` (2026-12-16) · **Revisado por:** Ana\n\n${written}\n`), "abc1234");
  assert.equal(referenceCommit(`**Commit:** \`def5678\` (2026-12-16)\n\n${written}\n`), "def5678");
  const update = sectionOf(skill, "6. Update an existing map");
  assert.match(update, /`\*\*Actualización automática:\*\*` line/);
  assert.match(update, /first commit on that line as the base/);
  assert.match(update, /Publishing takes that line off the index/);
  assert.match(skill, /^- \*\*The tech lead approves the exact pages\*\*[^\n]*one exception is an `auto` run/m);
});

test("setup offers the map job only where there is a map, says what it costs first, and never handles a secret", () => {
  const skill = skillText("setup");
  const offer = skill.slice(skill.indexOf("**The map's automatic update (optional).**"), skill.indexOf("## 4b. Code graph"));
  assert.match(offer, /references\/orbit-map\.yml` as `\.github\/workflows\/orbit-map\.yml`/);
  assert.match(offer, /only with the tech lead's "yes"/);
  assert.match(offer, /With no map yet[^\n]*don't add it/);
  assert.match(offer, /Before they answer/);
  assert.match(offer, /Nobody approves that update before it's published/);
  for (const secret of ["ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN", "ORBIT_ADO_PAT"]) assert.ok(offer.includes(`\`${secret}\``), secret);
  assert.match(offer, /Wiki: Read & write/);
  assert.match(offer, /Never ask for a secret's value/);
  assert.match(skill.split("\n").find((l) => l.startsWith("| Map update on merge")) ?? "", /orbit-map\.yml/);
});

test("the documents for people say how the map stays current, and what the job needs", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  const section = sectionOf(readme, "El mapa al día");
  for (const secret of ["ANTHROPIC_API_KEY", "ORBIT_ADO_PAT"]) assert.ok(section.includes(`\`${secret}\``), secret);
  assert.match(section, /`orbit-map`/);
  assert.match(section, /sin revisar/i);
  assert.match(sectionOf(readme, "Sumar un repo"), /\]\(#el-mapa-al-día\)/);
  assert.match(readFileSync(join(PLUGIN, "README.md"), "utf8"), /`references\/orbit-map\.yml`/);
  assert.match(flowDiagram(), /^\s+AM\[".*orbit-map.*"\]$/m);
  assert.match(flowDiagram(), /^\s+L -\. ".*" \.-> AM$/m);
});

// ---- take-epic: every released story of an epic, one after another ----
// It adds no rules about a story: those are take-task's. What it adds is the queue, the plans
// approved together, the branches stacked on one another, and what to do when one story stops.
const takeEpic = () => skillText("take-epic");
const part = (text, from, to) => text.slice(text.indexOf(from), to ? text.indexOf(to) : undefined);

test("take-epic is a queue over take-task: it reads that skill, and doesn't run it as a command", () => {
  const skill = takeEpic();
  assert.match(skill, /^---\nname: take-epic\n/);
  assert.match(skill, /^argument-hint: "\[epic or feature id\]"$/m);
  for (const start of ["**Azure DevOps tool names.**", "**Repos from before the rename.**"]) {
    const line = (name) => skillText(name).split("\n").find((l) => l.startsWith(start));
    assert.equal(line("take-epic"), line("take-task"), `${start} is the same text in both`);
  }
  assert.match(skill, /\$\{CLAUDE_PLUGIN_ROOT\}\/skills\/take-task\/SKILL\.md/);
  assert.match(skill, /Don't invoke it as a command/);
  assert.match(skillText("take-task"), /\*\*Anything else\*\* \(Epic, Feature\): stop\.[^\n]*`\/orbit:take-epic <id>`/);
});

test("every part of take-task that take-epic sends the reader to is there, under that name", () => {
  const epic = takeEpic();
  const task = skillText("take-task");
  const named = [...epic.matchAll(/`take-task`(?:'s)?,? (?:step \d(?:\.\d)?,? )?"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(named.length >= 6, `found only ${named.length} named parts`);
  for (const name of named) assert.ok(task.toLowerCase().includes(name.toLowerCase()), `take-task has no "${name}"`);
  const steps = new Set([...epic.matchAll(/`take-task`(?:'s)?,? step (\d)/g)].map((m) => m[1]));
  assert.ok(steps.size >= 5);
  for (const n of steps) assert.match(task, new RegExp(`^## ${n}\\. `, "m"), `take-task has no step ${n}`);
  // "step 3.1" is the first numbered item of take-task's step 3: assigning and moving to in progress.
  assert.match(epic, /`take-task`'s step 3\.1 says: assign, `inProgress`/);
  assert.match(sectionOf(task, "3. Take it"), /^1\. Assign it and move it to `inProgress`/m);
});

test("take-epic keeps one pull request per story, takes only what the PO released, and never merges", () => {
  const skill = takeEpic();
  assert.match(skill, /\*\*One story, one branch, one pull request\.\*\* Never one pull request for several stories, and never one branch for the epic/);
  assert.match(skill, /Never one in `draft`, never someone else's, and never a move to `ready`/);
  assert.match(skill, /\*\*One story at a time\.\*\*/);
  assert.match(skill, /\*\*Never merge\*\*, and never move a story to `pendingAcceptance` before its pull request is merged into `baseBranch`/);
  const read = sectionOf(skill, "1. Read the epic and its stories");
  assert.match(read, /^\| `draft` \| Out\./m);
  assert.match(read, /^\| Assigned to someone else \| Out\./m);
  assert.match(read, /\*\*A story, a bug or a Task:\*\*[^\n]*`\/orbit:take-task <id>`[^\n]*stop/);
  assert.match(read, /Check each story in the queue against the contract now[^\n]*before anything is taken/);
});

test("take-epic gets every plan approved in one sitting, before any code, and writes down what was approved", () => {
  const skill = takeEpic();
  const at = (heading) => skill.indexOf(`\n## ${heading}`);
  assert.ok(at("3. Plan every story") > 0 && at("3. Plan every story") < at("4. One sitting") && at("4. One sitting") < at("5. Build the stories"));
  assert.match(skill, /\*\*Every plan is approved before the first line of code\*\*, by the dev, in one sitting/);
  assert.match(skill, /\*\*An approval covers the plan that was shown\.\*\*[^\n]*Never approve a changed plan yourself/);

  const plan = sectionOf(skill, "3. Plan every story");
  assert.match(plan, /`<main checkout>\/\.orbit\/epics\/AB<epic id>\/AB<story id>-plan\.md`, not in `docs\/superpowers\/plans\/`/);
  assert.match(plan, /acceptance criteria as the board has them, word for word/);
  assert.match(plan, /planned against that story's plan\*\*, not against code that doesn't exist yet/);
  assert.match(plan, /Create no Tasks, branches or story worktrees here, and change nothing on the board/);
  assert.match(plan, /\*\*With `spec-kit` this step is skipped\.\*\*[\s\S]*the dev has to be there between stories/);

  const sitting = sectionOf(skill, "4. One sitting: the dev approves");
  const questions = ["The plans.", "Reserve the stories.", "A worktree for each story", "Files git ignores that the tests need", "Work outside the stories.", "Comments for the PO", "The deep security review", "A design system that isn't defined"];
  questions.forEach((q, i) => assert.ok(sitting.includes(`${i + 1}. **${q}`), `question ${i + 1}: ${q}`));
  assert.match(sitting, /They stay in `ready` until their turn/);
  assert.match(sitting, /Copy none the dev didn't name/);
  assert.match(sitting, /\*\*Write the run file\*\* before any code, `<main checkout>\/\.orbit\/epics\/AB<epic id>\/run\.md`/);
  assert.match(sitting, /with the `\/rev` test and without touching its state/);
  // The folder the run's files live in is one git must ignore, and setup is what adds it.
  assert.match(sectionOf(skill, "0. Prepare"), /`git check-ignore -q \.orbit`/);
  assert.match(skillText("setup"), /`\.orbit\/` \(the local copy of the wiki/);
});

test("take-epic moves a story to in progress only at its turn, and checks first that it's still the story that was approved", () => {
  const workspace = part(takeEpic(), "### 5.1 Its workspace", "### 5.2");
  const items = workspace.split("\n").filter((l) => /^\d\. /.test(l));
  assert.match(items[0], /^1\. \*\*Read the story again\.\*\*[^\n]*acceptance criteria aren't the ones its plan file starts with, set it aside/);
  assert.match(items[1], /^2\. \*\*Take it\*\*[^\n]*Only now: a story isn't in progress while it waits its turn/);
  assert.match(workspace, /never remove one here/);
  assert.match(workspace, /If they fail on a branch that starts from `baseBranch`, end the run/);
});

test("take-epic stacks a story only on one it needs, and its pull request shows only its own changes and names only its own story", () => {
  const skill = takeEpic();
  const order = sectionOf(skill, "2. Order the queue");
  assert.match(order, /Don't stack a story that needs nothing/);
  assert.match(order, /because a branch has one base/);
  assert.match(order, /If two stories need each other, stop/);

  const pr = part(skill, "### 5.4 Its pull request", "### 5.5");
  assert.match(pr, /`gh pr create --base <baseBranch>`, or `--base <the branch it's stacked on>`/);
  assert.match(pr, /opened as a draft\*\* \(`--draft`\)\. A draft can't be merged/);
  assert.match(pr, /\*\*Only this story's `AB#<id>`\*\* in the title and the description/);
  const note = pr.split("\n").find((l) => l.trim().startsWith("> **Stacked on"));
  assert.ok(note, "the note a stacked pull request starts with");
  assert.doesNotMatch(note, /AB#/, "it names the other pull request, never the other story");
  assert.match(note, /`\/orbit:take-epic <epic id>`/);

  // Why: sync finds a story's pull requests by AB#<id>, an open one holds the story back, and it
  // counts only the ones whose base is the base branch. take-task does the same after a merge.
  const sync = skillText("sync");
  assert.match(sync, /--search "AB#<id> in:title,body"/);
  assert.match(sync, /\| A PR is open \(even if another is merged\) \| Waiting for review: don't move it \|/);
  assert.match(sync, /Count only PRs whose base is `baseBranch`/);
  assert.match(sectionOf(skillText("take-task"), "6. After the merge"), /merged into `baseBranch` \(`gh pr view <branch> --json state,mergedAt,baseRefName`\)[^\n]*another story's branch[^\n]*isn't delivered yet/);
});

test("take-epic sets a story aside instead of waiting or working around it, and the run goes on with the ones that don't need it", () => {
  const skill = takeEpic();
  const aside = part(skill, "### 5.5 A story that can't go on", "\n## 6.");
  assert.match(aside, /Don't wait for an answer in the middle of the run, and don't work around it/);
  assert.match(aside, /push nothing that fails/);
  assert.match(aside, /Set aside with it every story that needs it, and go on with the next one that doesn't/);
  assert.match(aside, /A move to `blocked` and its comment need the dev's "yes"/);
  const fits = part(skill, "### 5.2 Does the plan still fit", "### 5.3");
  assert.match(fits, /\*\*What is built changed\*\*[^\n]*The approval doesn't cover it: set the story aside/);
  assert.match(fits, /list each one in the pull request under "Plan changes"/);
  const report = sectionOf(skill, "7. Report");
  for (const heading of ["To review:", "Set aside:", "Follow-ups:", "Still with the PO:", "Reserved and not built:"]) assert.ok(report.includes(`**${heading}**`), heading);
  assert.match(report, /unassign only with their "yes"/);
});

// The git commands take-epic gives for stacked branches, run as written on a real repository:
// three stories, the second on the first and the third on the second.
const gitEnv = { PATH: process.env.PATH, HOME: tmpdir(), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" };
const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: gitEnv });
const ok = (cwd, ...args) => {
  const r = git(cwd, ...args);
  assert.equal(r.status, 0, `git ${args.join(" ")}\n${r.stderr}`);
  return r.stdout.trim();
};
// A command the skill writes between backticks, with its <placeholders> filled in.
const skillGit = (start, values) => {
  const all = [...takeEpic().matchAll(/`git ([^`]+)`/g)].map((m) => m[1]);
  const found = all.find((c) => c === start) ?? all.find((c) => c.startsWith(start));
  assert.ok(found, `take-epic has no \`git ${start}…\``);
  return found.replace(/<([^>]+)>/g, (_, name) => (assert.ok(name in values, `<${name}> in: git ${found}`), values[name])).split(" ");
};
function stackedEpic() {
  const dir = mkdtempSync(join(tmpdir(), "take-epic-"));
  const origin = join(dir, "origin.git");
  const main = join(dir, "main");
  ok(dir, "init", "--bare", "-b", "main", origin);
  ok(dir, "clone", origin, main);
  const commit = (cwd, file, message) => {
    writeFileSync(join(cwd, file), `${file}\n`);
    ok(cwd, "add", file);
    ok(cwd, "commit", "-m", message);
    return ok(cwd, "rev-parse", "HEAD");
  };
  commit(main, "base.txt", "base");
  ok(main, "push", "origin", "HEAD:main");
  ok(main, "fetch", "origin", "main");
  // 5.1: a worktree for each story, its branch starting from the story's base.
  const story = (id, base) => {
    const branch = `feature/AB${id}-story`;
    ok(main, ...skillGit("worktree add --no-track", { branch, "main checkout": main, "story id": String(id), base }));
    const folder = join(main, ".claude", "worktrees", `AB${id}`);
    const startedFrom = ok(folder, ...skillGit("rev-parse HEAD", {}));
    commit(folder, `story-${id}.txt`, `AB#${id} its change`);
    return { branch, folder, startedFrom };
  };
  const a = story(1, "origin/main");
  const b = story(2, a.branch);
  const c = story(3, b.branch);
  return { main, a, b, c };
}
const files = (cwd) => ok(cwd, "ls-files").split("\n").sort();
const ownCommits = (cwd, base) => ok(cwd, "log", "--format=%s", `${base}..HEAD`).split("\n").filter(Boolean);

test("take-epic's worktrees start from the story's base: a stacked story has the code of the one below, and its branch follows nothing", () => {
  const { a, b, c } = stackedEpic();
  assert.deepEqual(files(a.folder), ["base.txt", "story-1.txt"]);
  assert.deepEqual(files(b.folder), ["base.txt", "story-1.txt", "story-2.txt"]);
  assert.deepEqual(files(c.folder), ["base.txt", "story-1.txt", "story-2.txt", "story-3.txt"]);
  assert.equal(b.startedFrom, ok(a.folder, "rev-parse", "HEAD"), "the commit written in the run file is the tip of the story below");
  for (const s of [a, b, c]) assert.notEqual(git(s.folder, "rev-parse", "--abbrev-ref", "@{upstream}").status, 0, "--no-track: a plain push can't aim at the base");
  // What the pull request of the second story shows against its base: its own commit and nothing else.
  assert.deepEqual(ownCommits(b.folder, a.branch), ["AB#2 its change"]);
});

test("after a squash merge of the story below, take-epic's rebase leaves the stacked branch with only its own commits, and then the one above it", () => {
  const { main, a, b, c } = stackedEpic();
  // The first story's pull request is merged as one new commit: its own commits never reach main.
  ok(main, "merge", "--squash", a.branch);
  ok(main, "commit", "-m", "AB#1 story (#10)");
  ok(main, "push", "origin", "HEAD:main");
  ok(b.folder, "fetch", "origin");

  const inBase = git(b.folder, ...skillGit("merge-base --is-ancestor", { "that commit": b.startedFrom, baseBranch: "main" }));
  assert.equal(inBase.status, 1, "the commit the branch started from isn't in the base: it was squashed");
  ok(b.folder, ...skillGit("rebase --onto origin/", { baseBranch: "main", "that commit": b.startedFrom, branch: b.branch }));
  assert.deepEqual(ownCommits(b.folder, "origin/main"), ["AB#2 its change"], "the old copy of the first story's commit is gone");
  assert.deepEqual(files(b.folder), ["base.txt", "story-1.txt", "story-2.txt"]);

  // The third story sat on the second one's old commits: it moves the same way, onto the second one's branch.
  ok(c.folder, ...skillGit("rebase --onto <branch>", { branch: b.branch, "the commit it started from": c.startedFrom, "its branch": c.branch }));
  assert.deepEqual(ownCommits(c.folder, b.branch), ["AB#3 its change"]);
  assert.deepEqual(ownCommits(c.folder, "origin/main"), ["AB#3 its change", "AB#2 its change"]);
  assert.deepEqual(files(c.folder), ["base.txt", "story-1.txt", "story-2.txt", "story-3.txt"]);
});

test("after a merge commit of the story below, take-epic finds the stacked branch fine as it is", () => {
  const { main, a, b } = stackedEpic();
  ok(main, "merge", "--no-ff", "-m", "Merge pull request #10", a.branch);
  ok(main, "push", "origin", "HEAD:main");
  ok(b.folder, "fetch", "origin");
  const inBase = git(b.folder, ...skillGit("merge-base --is-ancestor", { "that commit": b.startedFrom, baseBranch: "main" }));
  assert.equal(inBase.status, 0, "its commits are in the base as they were: nothing to rewrite");
  assert.deepEqual(ownCommits(b.folder, "origin/main"), ["AB#2 its change"], "against the base, the pull request shows only this story");
});

test("take-epic's planning worktree shows the base branch's code and holds no branch", () => {
  const { main } = stackedEpic();
  writeFileSync(join(main, "local-change.txt"), "not committed\n");
  ok(main, ...skillGit("worktree add --detach", { "main checkout": main, "epic id": "9", baseBranch: "main" }));
  const folder = join(main, ".claude", "worktrees", "AB9-plan");
  assert.deepEqual(files(folder), ["base.txt"]);
  assert.equal(ok(folder, "rev-parse", "--abbrev-ref", "HEAD"), "HEAD", "detached: no branch to clean up");
  assert.equal(existsSync(join(folder, "local-change.txt")), false, "what isn't committed in the main checkout doesn't reach the plans");
  ok(main, "worktree", "remove", folder);
});

test("take-epic comes back to an epic from its run file and the board, and brings a stacked pull request up to date only with the dev's yes", () => {
  const back = sectionOf(takeEpic(), "6. Come back to an epic");
  assert.match(back, /Read `run\.md`, then the board and GitHub, which win over the file/);
  assert.match(back, /`gh pr view <n> --json state,isDraft,baseRefName,mergedAt,mergeStateStatus`/);
  assert.match(back, /Show the dev the steps and do them with their "yes", from the story's own worktree/);
  assert.match(back, /`git push --force-with-lease`/);
  assert.doesNotMatch(back, /push --force(?!-with-lease)/);
  assert.match(back, /`gh pr edit <n> --base <baseBranch>`[^\n]*`gh pr ready <n>`/);
  assert.match(back, /its `baseRefName` isn't `baseBranch`[^\n]*`\/orbit:sync` won't see it/);
  assert.match(back, /it's planned and approved again: steps 3 and 4, for those stories only/);
  assert.match(sectionOf(takeEpic(), "0. Prepare"), /If `run\.md` is already there, this epic was started before: go to step 6/);
});

test("the documents for people say how a whole epic is taken, and in which order its pull requests are merged", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  assert.match(sectionOf(readme, "Comandos"), /^\| `\/orbit:take-epic <id>` \| Dev \|/m);
  const section = sectionOf(readme, "Tomar una épica entera");
  assert.match(section, /un PR por historia/i);
  assert.match(section, /borrador/);
  assert.match(section, /`\/orbit:take-epic <id>` otra vez/);
  assert.match(section, /Spec Kit/);
  assert.match(sectionOf(readme, "Cómo funciona"), /\]\(#tomar-una-épica-entera\)/);
  assert.match(readFileSync(join(PLUGIN, "README.md"), "utf8"), /^\| `\/orbit:take-epic <id>` \| Dev \|/m);
  const diagram = flowDiagram();
  assert.match(diagram, /^\s+TE\["\/orbit:take-epic id<br\/>.*"\]$/m);
  assert.match(diagram, /^\s+AS -- ".*" --> TE --> GE$/m);
  assert.match(diagram, /^\s+GE -- ".*" --> H$/m);
  assert.match(lineOf("setup", /what is theirs: `\/orbit:take-task <id>`/), /`\/orbit:take-epic <id>`/);
  assert.match(lineOf("assign", /Remind the PO of what comes next/), /`\/orbit:take-epic <id>`/);
});

// ---- create-epic: the screens of the design are the PO's choice ----
const screens = () => {
  const skill = skillText("create-epic");
  return part(skill, "**Screens** (only when the epic has a user interface).", "**Code graph**");
};

test("create-epic asks once whether the design comes with screens, says what each choice costs, and makes them when nobody chooses", () => {
  const block = screens();
  assert.match(block, /They are optional\./);
  assert.match(block, /ask once, with the question tool, saying what each choice means/);
  assert.match(block, /^- \*\*With screens\*\* \(recommended when the epic adds screens or changes how a flow works\)/m);
  assert.match(block, /^- \*\*Without screens\*\*:[^\n]*What the words don't say, the dev decides while building/m);
  assert.match(block, /Don't ask when the PO already said it[^\n]*"sin pantallas"[^\n]*don't ask it twice in one run/);
  assert.match(block, /With no answer, or a PO who isn't sure, make the screens/);
});

test("skipping the screens skips only the screens: the design stage, its approval and the design system stay", () => {
  const skill = skillText("create-epic");
  const block = screens();
  assert.match(block, /The UI design stage and its approval always happen for an epic with an interface, and so does the design system above/);
  assert.match(block, /\*\*Without screens\.\*\* Tell Sally not to make HTML, images or any other mockup/);
  assert.match(block, /The PO approves that text as the design/);
  for (const what of ["what the person sees and in which order", "the texts", "the states (empty, loading, error, no permission)", "the design file's components it uses"]) assert.ok(block.includes(what), what);
  assert.match(lineOf("create-epic", /^\| UI design \|/), /Only if the epic has a user interface\.[^|]*Its screens are optional/);
  assert.match(skill, /There is a human approval at every stage: PRD, design, architecture and stories/);
});

test("without screens, each story says what the person sees, and the contract asks for it", () => {
  assert.match(screens(), /Tell `bmad-agent-po` there are no screens to point to: each story with an interface says in its Design section what the person sees/);
  assert.match(lineOf("create-epic", /a story with screens names in Design the files it implements/), /in an epic designed without screens, a story with an interface says there what the person sees/);
  const contract = readFileSync(join(HERE, "story-contract.md"), "utf8");
  assert.match(contract.split("\n").find((l) => l.startsWith("3. **Design**")), /When the design has no screens, the story says here what the person sees: the elements, their order, the texts and the states\./);
});

test("the design page says the epic was designed without screens, so nobody takes the choice for files that got lost", () => {
  const publish = sectionOf(skillText("create-epic"), "3. Publish the documents to the wiki");
  const line = publish.split("\n").find((l) => l.startsWith("- **An epic designed without screens**"));
  assert.ok(line);
  assert.match(line, /still has the `## Pantallas` section/);
  assert.match(line, /`Sin pantallas: esta épica se diseñó solo en texto, por decisión de <who> \(<date>\)\.`/);
  assert.match(line, /Don't run the program when there is no file to send/);
  assert.match(line, /never write there that screens are missing or not uploaded yet/);
  // The other case keeps its own words: files that exist and didn't go up.
  assert.match(publish, /\| 3 \| No Azure CLI session on this machine\. \|[^\n]*say they aren't uploaded yet/);
  // take-task reads that line, and builds from the story instead of waiting for files.
  const reads = lineOf("take-task", /^- \*\*An epic designed without screens\*\*/);
  assert.match(reads, /says `Sin pantallas` under `## Pantallas`/);
  assert.match(reads, /that's the PO's choice, not a file that got lost/);
  assert.match(reads, /list in the PR description each thing about the layout you had to decide/);
});

test("a design the PO already has somewhere else is taken as it is, and isn't drawn again", () => {
  const block = screens();
  assert.match(block, /If the PO has the design somewhere else \(a Figma link, images, a PDF\), take the links and the files as they are/);
  assert.match(block, /doesn't draw them again/);
  // The upload program takes those kinds of file.
  const attach = readFileSync(join(PLUGIN, "scripts", "wiki-attach.mjs"), "utf8");
  for (const ext of ["png", "pdf"]) assert.match(attach, new RegExp(`\\b${ext}\\b`), `wiki-attach handles .${ext}`);
});

test("the documents for people say the screens are optional", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  assert.match(sectionOf(readme, "Comandos").split("\n").find((l) => l.startsWith("| `/orbit:create-epic")), /pantallas[^|]*opcional/i);
  assert.match(sectionOf(readme, "Qué queda en la Wiki").split("\n").find((l) => l.startsWith("| `/Epicas`")), /cuando la épica las tiene/);
  assert.match(readFileSync(join(PLUGIN, "README.md"), "utf8").split("\n").find((l) => l.startsWith("| `/orbit:create-epic")), /screens are optional/i);
});

// ---- add-story: more stories for an epic that already exists ----
const addStory = () => skillText("add-story");

test("add-story starts like the other PO skills, works inside the epic's approved documents and creates only drafts", () => {
  const skill = addStory();
  assert.match(skill, /^---\nname: add-story\n/);
  assert.match(skill, /^argument-hint: "<epic id or title> \[what was left out\]"$/m);
  for (const start of ["**Azure DevOps tool names.**", "**Repos from before the rename.**", "2. Read the contract:"]) {
    const line = (name) => skillText(name).split("\n").find((l) => l.startsWith(start));
    assert.equal(line("add-story"), line("create-epic"), `${start} is the same text in both`);
  }
  assert.match(skill, /Never run `bmad-build`, `bmad-build-auto` or the dev agent/);
  assert.match(skill, /\*\*The epic's approved documents are the frame\.\*\*[^\n]*never rewrites them[^\n]*is changed first, with `\/orbit:refine`/);
  assert.match(skill, /\*\*Stories are created in `draft`\.\*\* Never `ready` or any later state/);
  assert.match(skill, /\*\*A story the PO already released isn't edited here\.\*\*/);
  assert.match(skill, /\*\*One explicit "yes" from the PO\*\* before anything is created or changed/);
});

test("add-story reads the epic's documents and its stories, and says where each thing goes before writing any", () => {
  const skill = addStory();
  const read = sectionOf(skill, "1. Read the epic");
  assert.match(read, /`PRD`, `Diseno UX` and `Arquitectura`/);
  assert.match(read, /Read them from the wiki, not from the local copy/);
  assert.match(read, /\*\*The epic has no pages\*\*[^\n]*say so/);
  assert.match(read, /then `get` with `expand` `All` for each one, to have its criteria/);
  assert.ok(skill.indexOf("## 2. Say where each thing goes") < skill.indexOf("## 3. Write the stories"));

  const where = sectionOf(skill, "2. Say where each thing goes");
  const row = (start) => where.split("\n").find((l) => l.startsWith(`| ${start}`)) ?? "";
  assert.match(row("A story already covers it"), /\| Nothing to add\. Name the story, its state and the criterion that covers it\./);
  assert.match(row("One more case of a story that is still in `draft`"), /Offer to add the criterion to that story instead of writing a new one/);
  assert.match(row("One more case of a story in `ready` or later"), /A new story that depends on that one\. The released story isn't touched/);
  assert.match(row("A requirement of the PRD that no story covers"), /A new story that names the requirement/);
  assert.match(row("Something the PRD doesn't ask for"), /a new requirement in the PRD that the PO approves with it/);
  const no = row("It contradicts the PRD");
  assert.match(no, /needs a screen or a flow the design doesn't have/);
  assert.match(no, /a technical decision the architecture didn't make/);
  assert.match(no, /\| Not here\.[^|]*`\/orbit:refine <epic id>`[^|]*it's another epic: `\/orbit:create-epic`/);
  assert.match(row("Something that worked and now doesn't"), /\| A bug\./);
  assert.match(where, /If nothing is left to write, say so and stop/);
});

test("add-story adds to the PRD without rewriting it, and to a story only while it's a draft", () => {
  const skill = addStory();
  const approval = sectionOf(skill, "4. Check, and ask for the PO's approval");
  assert.match(approval, /Never publish a story that doesn't meet it/);
  assert.match(approval, /Each new requirement, as it would read in the PRD/);
  assert.match(approval, /that story's criteria before and after/);
  assert.match(approval, /Without an explicit "yes", write nothing/);

  const publish = sectionOf(skill, "5. Publish");
  assert.match(publish, /a section `## Requisitos agregados`[^\n]*Change nothing else on the page/);
  assert.match(publish, /If it's no longer in `draft`, don't change it, and say so/);
  assert.match(publish, /a `test` of `\/rev`[^\n]*the criteria it had, word for word and in their order, and the new one at the end/);
});

test("add-story publishes a story with the fields create-epic uses, under the epic, and reads it back", () => {
  const publish = sectionOf(addStory(), "5. Publish");
  const epic = sectionOf(skillText("create-epic"), "4. Publish to Azure Boards");
  for (const field of ["System.Title", "System.Description", "Microsoft.VSTS.Common.AcceptanceCriteria", "System.State", "System.Tags"]) {
    for (const [name, text] of [["add-story", publish], ["create-epic", epic]]) assert.match(text, new RegExp(`^   - \`${field.replaceAll(".", "\\.")}\``, "m"), `${name}: ${field}`);
  }
  assert.match(publish, /look for it first \(same title, same parent\)/);
  assert.match(publish, /type `parent`, from each story to the epic/);
  assert.match(publish, /`predecessor` and `successor`/);
  assert.match(publish, /\*\*Read everything back\*\*[^\n]*the state is `draft`, the parent is the epic, the criteria field isn't empty and the tags are there/);
  assert.match(publish, /add the new stories to its table of work items/);
  assert.match(sectionOf(addStory(), "6. Report"), /`\/orbit:assign <id> \[person\]`[\s\S]*`\/orbit:take-epic`/);
});

// ---- tags: what a story touches ----
const tagsOf = (name) => {
  const text = skillText(name);
  const from = text.indexOf("**Tags.**");
  assert.notEqual(from, -1, `${name} has no Tags block`);
  return text.slice(from, text.indexOf("\n\n", text.indexOf("A story that touches none of them", from)));
};

test("a story's tags say what it touches, from its own sections, the same in create-epic and add-story", () => {
  assert.equal(tagsOf("add-story"), tagsOf("create-epic"));
  const tags = tagsOf("create-epic");
  assert.match(tags, /Every story gets `bmad; orbit`, and after them each of these that applies/);
  assert.deepEqual([...tags.matchAll(/^- `([a-z-]+)`:/gm)].map((m) => m[1]), ["ui", "data", "security"]);
  assert.match(tags, /^- `ui`: its Design section isn't "N\/A"\.$/m);
  assert.match(tags, /^- `data`: its "Data and migrations" section isn't "No schema change"\.$/m);
  assert.match(tags, /^- `security`: it touches a sensitive surface: /m);
  assert.match(tags, /A story that touches none of them carries only `bmad; orbit`/);
  assert.match(tags, /Never add another tag, and never translate these: searches use them as written/);
  assert.match(tags, /the skills read a story's sections, not its tags/);
  // The two values the tags are read from are the contract's own words.
  const contract = readFileSync(join(HERE, "story-contract.md"), "utf8");
  assert.match(contract, /or "N\/A" if there is no UI/);
  assert.match(contract, /If not, "No schema change"/);
});

test("the tags other searches depend on stay as they were", () => {
  const epic = skillText("create-epic");
  assert.match(epic, /The epic and features get `bmad; orbit` and nothing else: the duplicate check above depends on `orbit`/);
  assert.match(epic, /\[System\.Tags\] CONTAINS 'orbit' OR \[System\.Tags\] CONTAINS 'orbita' OR \[System\.Tags\] CONTAINS 'ai-flow'/);
  assert.match(lineOf("take-task", /`System\.Tags` = `orbit; follow-up`/), /plus what it touches when that is clear: `ui`, `data` or `security`/);
  assert.match(skillText("take-task"), /for items tagged `follow-up` related to this story/);
  assert.match(skillText("security-review"), /^   - `System\.Tags` = `orbit; security`\.$/m);
});

test("a planned story tagged security isn't taken for a security finding already filed", () => {
  const search = lineOf("security-review", /Look for the ones already filed/);
  assert.match(search, /\[System\.Tags\] CONTAINS 'security' AND \[System\.Tags\] NOT CONTAINS 'bmad'/);
  assert.match(search, /it isn't a finding/);
});

test("the documents and the other skills say how to add a story to an epic, and what the tags mean", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  assert.match(sectionOf(readme, "Comandos"), /^\| `\/orbit:add-story <épica> <qué faltó>` \| PO \/ PM \|/m);
  const how = sectionOf(readme, "Cómo funciona");
  assert.match(how, /`\/orbit:add-story`/);
  for (const tag of ["ui", "data", "security"]) assert.ok(how.includes(`\`${tag}\``), `the README names the tag ${tag}`);
  const plugin = readFileSync(join(PLUGIN, "README.md"), "utf8");
  assert.match(plugin, /^\| `\/orbit:add-story <epic> \[what was left out\]` \| PO \/ PM \|/m);
  assert.match(plugin, /^- Tags on work items: /m);
  const diagram = flowDiagram();
  assert.match(diagram, /^\s+ADD\["\/orbit:add-story<br\/>.*"\]$/m);
  assert.match(diagram, /^\s+ADD -- ".*" --> E$/m);
  assert.match(diagram, /^\s+ADD -\. ".*" \.-> REF$/m);
  const epic = skillText("create-epic");
  assert.match(lineOf("create-epic", /^- \*\*A single story\*\*/), /`\/orbit:add-story` is the direct way/);
  assert.match(sectionOf(epic, "5. Wrap up"), /`\/orbit:add-story <epic id>`/);
  assert.match(skillText("setup"), /^- `\/orbit:add-story <epic> <what was left out>`: /m);
});

// ---- the README tells what 3.8.0 to 3.12.0 added ----
const rootReadme = () => readFileSync(join(ROOT, "README.md"), "utf8");
const tableRows = (text) => text.split("\n").filter((l) => l.startsWith("| ")).slice(1);

test("the README has a section for adding stories to an epic, with each case add-story sorts", () => {
  const readme = rootReadme();
  const section = sectionOf(readme, "Agregar historias a una épica");
  assert.ok(readme.indexOf("## Comandos") < readme.indexOf("## Agregar historias a una épica"));
  assert.ok(readme.indexOf("## Agregar historias a una épica") < readme.indexOf("## Tomar una épica entera"));
  // One row per case of the skill's table; "more than three or four stories" is a note below it.
  const cases = tableRows(sectionOf(skillText("add-story"), "2. Say where each thing goes"));
  assert.equal(tableRows(section).length, cases.length - 1);
  assert.match(cases.at(-1), /^\| More than three or four stories \|/);
  assert.match(section, /\*\*Más de tres o cuatro historias probablemente son otra épica\.\*\*/);
  assert.match(section, /Cambia un documento aprobado: primero se cambia con `\/orbit:refine`, y después se agrega la historia/);
  assert.match(section, /\*\*Nada se publica sin un "sí" del PO\*\*/);
  assert.match(section, /\*\*Las historias nuevas quedan en borrador\*\*[^\n]*`\/orbit:assign`/);
  assert.match(section, /bajo "Requisitos agregados", con la fecha y quién lo aprobó/);
  assert.match(skillText("add-story"), /a section `## Requisitos agregados`/);
  assert.match(section, /\*\*Una historia ya liberada no se edita\.\*\*/);
  assert.match(section, /`\/orbit:take-epic`/);
  assert.match(sectionOf(readme, "Cómo funciona"), /\]\(#agregar-historias-a-una-épica\)/);
  assert.match(sectionOf(readme, "Si algo falla"), /^\| `\/orbit:add-story` no agregó algo que pediste \|/m);
});

test("the README says which tags each kind of work item gets, and they are the ones the skills write", () => {
  const readme = rootReadme();
  const section = sectionOf(readme, "Etiquetas en Boards");
  const row = (start) => section.split("\n").find((l) => l.startsWith(`| ${start}`)) ?? "";
  assert.match(row("Épica o feature"), /\| `bmad; orbit` \|$/);
  assert.match(row("Historia de `create-epic` o de `add-story`"), /`bmad; orbit`, más lo que toca: `ui`, `data`, `security`/);
  assert.match(row("Pendiente que un dev encontró"), /`orbit; follow-up`, más lo que toca cuando está claro/);
  assert.match(row("Hallazgo de `/orbit:security-review`"), /\| `orbit; security` \|$/);
  // The three tags, in the skills' order.
  assert.deepEqual(
    [...section.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]),
    [...tagsOf("create-epic").matchAll(/^- `([a-z-]+)`:/gm)].map((m) => m[1]),
  );
  assert.match(section, /Orbit no decide nada por una etiqueta/);
  assert.match(section, /\*\*No se traducen\.\*\*/);
  assert.match(section, /En una historia planeada va junto a `bmad`; en un hallazgo de una revisión, no/);
  assert.ok(readme.indexOf("## Seguridad") < readme.indexOf("## Etiquetas en Boards"));
  assert.match(sectionOf(readme, "Cómo funciona"), /\]\(#etiquetas-en-boards\)/);
});

test("the README tells what 3.8.0 changed for people: the PO's criteria and the language of the board", () => {
  const readme = rootReadme();
  assert.match(sectionOf(readme, "Cómo funciona"), /Los criterios de una historia liberada son del PO\.[^\n]*Claude no lo cambia: propone un comentario para el PO, espera su respuesta[^\n]*"Scope changes"/);
  assert.match(skillText("take-task"), /\*\*Never edit the acceptance criteria field yourself\.\*\*/);
  assert.match(skillText("take-task"), /In the pull request, under "Scope changes"/);
  const repo = sectionOf(readme, "Sumar un repo");
  assert.match(repo, /`\/orbit:setup lead` propone `"language": "es"` en `\.claude\/orbit\.json`/);
  assert.match(repo, /\*\*Dado\*\*, \*\*Cuando\*\*, \*\*Entonces\*\*/);
  assert.match(lineOf("setup", /\*\*Language of the board\*\*/), /Task titles, the keywords of the acceptance criteria, comments and follow-up items/);
  const fails = sectionOf(readme, "Si algo falla");
  assert.match(fails, /^\| Claude dejó un comentario para el PO sobre un criterio/m);
  assert.match(fails, /^\| `\/orbit:take-epic` dejó fuera una historia \|/m);
});

test("every link to a section of the README points to a heading the README has", () => {
  const readme = rootReadme();
  // GitHub's anchors: lower case, punctuation out, spaces to hyphens.
  const anchor = (heading) => heading.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s/g, "-");
  const headings = new Set([...readme.matchAll(/^#{1,6} (.+)$/gm)].map((m) => anchor(m[1])));
  const links = [...readme.matchAll(/\]\(#([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(links.length >= 10, `only ${links.length} links found`);
  for (const link of links) assert.ok(headings.has(link), `no heading for #${link}`);
});

// ---- refine: change what is already published ----
const refine = () => skillText("refine");

test("refine starts like the other PO skills, and never changes a story's state or a story a dev is building", () => {
  const skill = refine();
  assert.match(skill, /^---\nname: refine\n/);
  assert.match(skill, /^argument-hint: "<epic or story id> \[what to change\]"$/m);
  for (const start of ["**Azure DevOps tool names.**", "**Repos from before the rename.**", "2. Read the contract:"]) {
    const line = (name) => skillText(name).split("\n").find((l) => l.startsWith(start));
    assert.equal(line("refine"), line("create-epic"), `${start} is the same text in both`);
  }
  assert.match(skill, /Never run `bmad-build`, `bmad-build-auto` or the dev agent/);
  assert.match(skill, /\*\*The wiki and the board end up saying the same thing\.\*\*/);
  assert.match(skill, /\*\*Nothing is written until everything is approved\.\*\*/);
  assert.match(skill, /\*\*A story is changed only while nobody is building it\.\*\* In `draft`, yes\. In `ready`, only on the PO's machine, and with a comment that says what changed\. In `inProgress` or later, never here/);
  assert.match(skill, /\*\*Never change a story's state\.\*\*/);
  assert.match(skill, /\*\*Never overwrite someone else's edit\.\*\*/);
  assert.match(skill, /\*\*One explicit "yes" from the PO\*\* before anything is written/);
  // The role is read from the file assign reads it from.
  const role = "Read the role from `~/.claude/orbit.user.json` (on Windows, `%USERPROFILE%\\.claude\\orbit.user.json`).";
  assert.ok(skill.includes(role), "refine reads the role");
  assert.ok(skillText("assign").includes(role), "assign reads the role from the same file");
  assert.match(skill, /with the role `po`, a story in `ready` can be changed; with another role, or none, only a story in `draft`/);
});

test("refine finds where a change starts and changes the documents in the order they were planned, with create-epic's agents and approvals", () => {
  const skill = refine();
  const where = sectionOf(skill, "2. Say what the change touches");
  assert.deepEqual(tableRows(where).map((l) => l.split("|")[2].trim()), ["The PRD", "The design", "The architecture", "The stories"]);
  assert.match(where, /every document after that one is checked against the change, and so is every story/);

  const documents = sectionOf(skill, "3. Change the documents, in order");
  const mine = tableRows(documents).map((l) => l.split("|").map((c) => c.trim()));
  assert.deepEqual(mine.map((r) => r[1]), ["`PRD`", "`Diseno UX`", "`Arquitectura`"]);
  const theirs = skillText("create-epic").split("\n").filter((l) => /^\| (PRD|UI design|Architecture) \|/.test(l)).map((l) => l.split("|").map((c) => c.trim()));
  assert.equal(theirs.length, 3);
  assert.deepEqual(mine.map((r) => [r[2], r[3]]), theirs.map((r) => [r[2], r[4]]), "the agent and the approval of each stage");
  assert.match(documents, /\*\*change only what the refinement needs\*\*: every other line stays word for word/);
  assert.match(documents, /Don't go on to the next document without a "yes"/);
  assert.match(documents, /never take one person's "yes" for another's/);
  assert.match(documents, /One that goes away isn't deleted or renumbered/);
  assert.match(documents, /never edit it there/);
  // The parts of create-epic it sends the reader to exist there, under those names.
  const epic = skillText("create-epic");
  for (const name of ["Security", "Design system", "Screens", "Postgres", "Code graph", "Tags", "The design's screens"]) {
    assert.ok(skill.includes(`"${name}"`), `refine names "${name}"`);
    assert.match(epic, new RegExp(`\\*\\*${name}\\.?\\*\\*`), `create-epic has "${name}"`);
  }
});

test("with no change named, refine reviews and the PO chooses what to fix; what isn't a refinement goes elsewhere", () => {
  const where = sectionOf(refine(), "2. Say what the change touches");
  assert.match(where, /\*\*With no change named\*\*/);
  assert.match(where, /list what a dev would have to guess/);
  assert.match(where, /Show the list, ask which ones to fix, and go on with those as the change\. With nothing to fix, say so and stop/);
  assert.match(where, /that's another epic, for `\/orbit:create-epic`/);
  assert.match(where, /It only adds stories[^\n]*`\/orbit:add-story`/);
  assert.match(where, /Something that worked and now doesn't: a bug/);
});

test("what refine does to a story depends on its state, and the tags follow the story's sections", () => {
  const section = sectionOf(refine(), "4. Change the stories");
  const row = (start) => section.split("\n").find((l) => l.startsWith(`| ${start}`)) ?? "";
  assert.equal(tableRows(section).length, 5);
  assert.match(row("`draft`"), /\| Rewritten \(below\) and updated in step 5\. \|/);
  assert.match(row("`ready`, and the role is `po`"), /plus a comment on the story that says what changed/);
  assert.match(row("`ready`, and the role isn't `po`"), /\| Not changed here\./);
  assert.match(row("`inProgress` or `blocked`"), /\| Never changed here: a dev is building it against the criteria it had\.[^|]*propose a comment/);
  assert.match(row("`pendingAcceptance` or `closed`"), /`\/orbit:add-story`[^|]*or a bug/);
  assert.match(section, /Only a story that can be changed here can be split\. The original keeps its ID/);
  assert.match(section, /add or remove `ui`, `data` or `security`\. Leave every other tag as it is/);
  assert.match(section, /Never publish a story that doesn't meet it/);
  assert.match(section, /don't remove it; say so, and the PO removes it in Boards/);
});

test("refine writes the pages before the stories, reads each one again first, and leaves a record on the page", () => {
  const publish = sectionOf(refine(), "5. One approval, then publish");
  assert.match(publish, /Without an explicit "yes", write nothing/);
  const steps = ["1. **Screens**", "2. **Pages.**", "3. **Stories.**", "4. **New stories from a split**", "5. **Comments**", "6. **Read everything back**", "7. **The epic's page**"];
  const at = steps.map((step) => publish.indexOf(step));
  assert.ok(at.every((place, i) => place !== -1 && (i === 0 || place > at[i - 1])), `the steps are there, in order: ${at}`);
  assert.match(publish, /read it again \(`get_page_content`\) and compare it with the text you kept in step 1[^\n]*never overwrite it silently/);
  assert.match(sectionOf(refine(), "1. Read what there is"), /keep each one's text as you read it: step 5 compares against it/);
  assert.match(publish, /under `## Cambios` \(create the section if the page doesn't have it\): the date, what changed in one sentence, and who approved it/);
  assert.match(publish, /Never rename or move a page/);
  assert.match(publish, /a `test` of `\/rev` with the revision you read, then a `replace` of only the fields that change/);
  assert.match(publish, /Never `\/fields\/System\.State`/);
  assert.match(publish, /If its state is no longer one this skill can change, or its `rev` isn't the one you read, don't write/);
  assert.match(publish, /leaves the wiki ahead of the board: report exactly what was written and what wasn't/);
  assert.match(sectionOf(refine(), "6. Report"), /`\/orbit:take-epic`[^\n]*planned and approved again/);
});

test("the documents and the other skills say how to refine what is published", () => {
  const readme = rootReadme();
  assert.match(sectionOf(readme, "Comandos"), /^\| `\/orbit:refine <id> \[qué cambiar\]` \| PO \/ PM \|/m);
  const section = sectionOf(readme, "Refinar una historia o una épica");
  assert.ok(readme.indexOf("## Agregar historias a una épica") < readme.indexOf("## Refinar una historia o una épica"));
  assert.ok(readme.indexOf("## Refinar una historia o una épica") < readme.indexOf("## Tomar una épica entera"));
  // One row per state; the README tells the two cases of a released story in one row.
  assert.equal(tableRows(section).length, tableRows(sectionOf(refine(), "4. Change the stories")).length - 1);
  assert.match(section, /solo en la máquina del PO, y deja un comentario/);
  assert.match(section, /\*\*Nada se escribe hasta que todo está aprobado\.\*\*/);
  assert.match(section, /guarda una línea bajo "Cambios"/);
  assert.match(section, /\*\*Nunca cambia el estado de una historia\.\*\*/);
  assert.match(sectionOf(readme, "Cómo funciona"), /`\/orbit:refine`: \[Refinar una historia o una épica\]\(#refinar-una-historia-o-una-épica\)/);
  assert.match(sectionOf(readme, "Si algo falla"), /^\| `\/orbit:refine` no cambió una historia \|/m);
  assert.match(readFileSync(join(PLUGIN, "README.md"), "utf8"), /^\| `\/orbit:refine <id> \[what to change\]` \| PO \/ PM \|/m);
  const diagram = flowDiagram();
  assert.match(diagram, /^\s+REF\["\/orbit:refine<br\/>.*"\]$/m);
  assert.match(diagram, /^\s+D -\. ".*" \.-> REF$/m);
  assert.match(diagram, /^\s+REF -- ".*" --> E$/m);
  assert.match(sectionOf(skillText("create-epic"), "5. Wrap up"), /`\/orbit:refine <id>`/);
  assert.match(skillText("setup"), /^- `\/orbit:refine <id> \[what to change\]`: /m);
  assert.match(sectionOf(skillText("add-story"), "6. Report"), /a change to an approved document \(`\/orbit:refine`\)/);
});

// ---- every version updates the README ----
test("every skill has a row in the commands table of both READMEs, so a new command is never left out of them", () => {
  const skills = readdirSync(join(PLUGIN, "skills"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(PLUGIN, "skills", entry.name, "SKILL.md")))
    .map((entry) => entry.name);
  assert.ok(skills.length >= 14, `only ${skills.length} skills found`);
  const commands = sectionOf(rootReadme(), "Comandos");
  const plugin = readFileSync(join(PLUGIN, "README.md"), "utf8");
  for (const name of skills) {
    const row = new RegExp(`^\\| \`/orbit:${name}[ \`]`, "m");
    assert.match(commands, row, `README.md has no row for /orbit:${name}`);
    assert.match(plugin, row, `plugins/orbit/README.md has no row for /orbit:${name}`);
  }
  assert.match(readFileSync(join(ROOT, "CONTRIBUTING.md"), "utf8"), /^- Cada versión actualiza el \[README\]\(README\.md\) con lo nuevo, en el mismo cambio\./m);
});
