import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { analyze, plan, apply, mergeSettings, buildRules, parseArgs, POSTGRES_SKILLS, SECURITY_GUIDES, SECURITY_REVIEW } from "./codimersa-ia.mjs";

const CLI = fileURLToPath(new URL("./codimersa-ia.mjs", import.meta.url));
const repo = (files = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "cia-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), typeof content === "string" ? content : JSON.stringify(content));
  }
  return dir;
};
const run = (args, cwd) => execFileSync("node", [CLI, ...args], { cwd, encoding: "utf8" });

test("analyze reads a TypeScript repo's own scripts and dependencies", () => {
  const dir = repo({
    "package.json": {
      engines: { node: ">=22" },
      scripts: { test: "vitest run", lint: "eslint .", typecheck: "tsc --noEmit", build: "next build", dev: "next dev", "test:e2e": "playwright test" },
      dependencies: { next: "^16.1.0", react: "^19.0.0", pg: "^8.0.0" },
      devDependencies: { typescript: "~5.6.0", vitest: "^4.1.0", "@playwright/test": "^1.50.0", prisma: "^6.0.0" },
    },
    "pnpm-lock.yaml": "",
    "tsconfig.json": "{}",
    "docs/adr/0001.md": "x",
    ".github/workflows/ci.yml": "x",
  });
  const a = analyze(dir);
  assert.equal(a.packageManager, "pnpm");
  assert.deepEqual(a.languages, ["TypeScript 5, Node >=22"]);
  assert.deepEqual(a.frameworks, ["Next.js 16", "React 19"]);
  assert.equal(a.commands.test, "pnpm test");
  assert.equal(a.commands.e2e, "pnpm test:e2e");
  assert.equal(a.commands.lint, "pnpm lint");
  assert.equal(a.commands.build, "pnpm typecheck && pnpm build");
  assert.equal(a.commands.run, "pnpm dev");
  assert.equal(a.testFramework, "Vitest + Playwright (e2e)");
  assert.equal(a.migrations, "Prisma Migrate");
  assert.equal(a.database, "PostgreSQL");
  assert.equal(a.adrDir, "docs/adr");
  assert.deepEqual(a.ci, ["ci.yml"]);
});

test("analyze ignores npm's placeholder test script", () => {
  const a = analyze(repo({ "package.json": { scripts: { test: 'echo "Error: no test specified" && exit 1' } } }));
  assert.equal(a.commands.test, null);
  assert.equal(a.commands.install, "npm ci");
});

test("analyze reads a Python repo managed with uv", () => {
  const a = analyze(repo({ "pyproject.toml": 'requires-python = ">=3.12"\ndependencies = ["fastapi", "asyncpg"]\n[dependency-groups]\ndev = ["pytest", "ruff", "mypy"]', "uv.lock": "", "alembic.ini": "" }));
  assert.deepEqual(a.languages, ["Python >=3.12"]);
  assert.deepEqual(a.frameworks, ["FastAPI"]);
  assert.equal(a.commands.test, "uv run pytest");
  assert.equal(a.commands.install, "uv sync");
  assert.equal(a.migrations, "Alembic");
  assert.equal(a.database, "PostgreSQL");
});

test("analyze reports nothing it can't see in an empty folder", () => {
  const a = analyze(repo());
  assert.deepEqual(a.languages, []);
  assert.equal(a.commands.test, null);
  assert.equal(a.existing.isGitRepo, false);
  assert.equal(a.repository, "");
});

test("mergeSettings keeps what the repo already had", () => {
  const s = mergeSettings({ permissions: { allow: ["Bash(npm test)"] }, enabledPlugins: { "other@x": true }, extraKnownMarketplaces: { codimersa: { source: { source: "directory", path: "/local" } } } }, "spec-kit");
  assert.deepEqual(s.permissions, { allow: ["Bash(npm test)"] });
  assert.equal(s.enabledPlugins["other@x"], true);
  assert.equal(s.enabledPlugins["orbit@codimersa"], true);
  assert.equal(s.enabledPlugins["superpowers@claude-plugins-official"], undefined);
  assert.equal(s.extraKnownMarketplaces.codimersa.source.path, "/local");
  assert.equal(s.extraKnownMarketplaces.bmad.source.repo, "bmad-code-org/bmad-plugins");
});

test("buildRules fills only what was detected and leaves the rest as TODO", () => {
  const template = readFileSync(new URL("../plugins/orbit/references/engineering-rules-template.md", import.meta.url), "utf8");
  const a = analyze(repo({ "package.json": { scripts: { test: "jest" }, devDependencies: { jest: "^29.0.0" } } }));
  const out = buildRules(template, a, "2026-12-01");
  assert.match(out, /\| Unit tests \| `npm test` \|/);
  assert.match(out, /- Test framework and location: Jest\./);
  assert.match(out, /\| Database \| TODO \|/);
  assert.match(out, /- Migration tool: TODO\./);
  assert.match(out, /filled in by `codimersa-ia adopt` on 2026-12-01/);
  assert.equal(buildRules(template, analyze(repo()), "2026-12-01"), template);
});

test("plan never overwrites the team's files, but merges settings and .gitignore", () => {
  const dir = repo({ "docs/flow/engineering-rules.md": "ours", ".claude/settings.json": { model: "x" }, ".gitignore": "node_modules" });
  const items = plan(dir, analyze(dir), { devTool: "superpowers" });
  const by = Object.fromEntries(items.map((i) => [i.path, i]));
  assert.equal(by["docs/flow/engineering-rules.md"].action, "skip");
  assert.equal(by[".claude/settings.json"].action, "update");
  assert.equal(JSON.parse(by[".claude/settings.json"].content).model, "x");
  assert.equal(by[".gitignore"].content, "node_modules\n.claude/orbit.local.json\n.claude/settings.local.json\n_bmad-output/\ngraphify-out/\ndocs/superpowers/\n.superpowers/\n.orbit/\n.metrics/\n");
  assert.equal(by[".graphifyignore"].content, "_bmad/\n_bmad-output/\n");
  apply(dir, items);
  assert.equal(readFileSync(join(dir, "docs/flow/engineering-rules.md"), "utf8"), "ours");
  assert.ok(plan(dir, analyze(dir), { devTool: "superpowers" }).every((i) => i.action === "skip"), "a second run changes nothing");
});

test("the config leaves the board's states for /orbit:setup", () => {
  const dir = repo();
  const cfg = JSON.parse(plan(dir, analyze(dir), { devTool: "spec-kit", project: "Transformación Codimersa" }).find((i) => i.path === ".claude/orbit.json").content);
  assert.equal(cfg.project, "Transformación Codimersa");
  assert.equal(cfg.devTool, "spec-kit");
  assert.deepEqual(cfg.states, {});
  assert.equal(cfg.wiki.name, "");
  assert.equal(cfg.testCommand, analyze(dir).commands.test || "");
});

test("parseArgs separates commands, value flags and switches", () => {
  const a = parseArgs(["new", "pagos", "--project", "Setup", "--github", "--dev-tool=spec-kit"]);
  assert.deepEqual(a._, ["new", "pagos"]);
  assert.deepEqual(a.flags, { project: "Setup", github: true, "dev-tool": "spec-kit" });
});

test("adopt --dry-run writes nothing", () => {
  const dir = repo({ "go.mod": "module x\n\ngo 1.23\n" });
  const out = run(["adopt", dir, "--dry-run"]);
  assert.match(out, /go test \.\/\.\.\./);
  assert.match(out, /no se escribió nada/);
  assert.equal(existsSync(join(dir, ".claude")), false);
});

test("new creates a committed repo with the flow's files and refuses to reuse a folder", () => {
  const parent = repo();
  const env = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@codimersa.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@codimersa.com" };
  const out = execFileSync("node", [CLI, "new", "servicio-pagos", "--dir", parent], { encoding: "utf8", env });
  const dir = join(parent, "servicio-pagos");
  assert.match(out, /Primer commit hecho/);
  for (const f of [".claude/orbit.json", ".claude/settings.json", "docs/flow/story-contract.md", "docs/flow/engineering-rules.md", ".github/workflows/orbit-checks.yml", "README.md"]) assert.ok(existsSync(join(dir, f)), f);
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" }), "");
  assert.throws(() => execFileSync("node", [CLI, "new", "servicio-pagos", "--dir", parent], { encoding: "utf8", env, stdio: "pipe" }), /Ya existe/);
  assert.throws(() => execFileSync("node", [CLI, "new", "Mal Nombre"], { encoding: "utf8", stdio: "pipe" }), /minúsculas/);
});

test("a repo set up under the old name (ai-flow) doesn't get a second configuration", () => {
  const dir = repo({ ".claude/ai-flow.json": "{}\n", ".github/workflows/ai-flow-checks.yml": "name: x\n" });
  const items = plan(dir, analyze(dir), { devTool: "superpowers" });
  const by = (p) => items.find((i) => i.path === p);
  assert.equal(by(".claude/orbit.json").action, "skip");
  assert.match(by(".claude/orbit.json").why, /ai-flow\.json/);
  assert.equal(by(".github/workflows/orbit-checks.yml").action, "skip");
});

test("a repo set up when the plugin was called orbita doesn't get a second configuration", () => {
  const dir = repo({ ".claude/orbita.json": "{}\n", ".github/workflows/orbita-checks.yml": "name: x\n" });
  const items = plan(dir, analyze(dir), { devTool: "superpowers" });
  const by = (p) => items.find((i) => i.path === p);
  assert.equal(by(".claude/orbit.json").action, "skip");
  assert.match(by(".claude/orbit.json").why, /orbita\.json/);
  assert.equal(by(".github/workflows/orbit-checks.yml").action, "skip");
  assert.match(by(".github/workflows/orbit-checks.yml").why, /orbita-checks\.yml/);
});

test("mergeSettings moves the marketplace to the renamed repo and drops the plugin's old names", () => {
  const s = mergeSettings({
    extraKnownMarketplaces: { codimersa: { source: { source: "github", repo: "Codimersa/ia-plugins" } } },
    enabledPlugins: { "orbita@codimersa": true, "ai-flow@codimersa": true, "other@x": true },
  }, "spec-kit");
  assert.deepEqual(s.extraKnownMarketplaces.codimersa, { source: { source: "github", repo: "Codimersa/orbit" }, autoUpdate: true });
  assert.equal(s.enabledPlugins["orbit@codimersa"], true);
  assert.equal(s.enabledPlugins["orbita@codimersa"], undefined);
  assert.equal(s.enabledPlugins["ai-flow@codimersa"], undefined);
  assert.equal(s.enabledPlugins["other@x"], true);
  assert.deepEqual(mergeSettings({}, "spec-kit").extraKnownMarketplaces.codimersa, { source: { source: "github", repo: "Codimersa/orbit" }, autoUpdate: true });
});

test("mergeSettings also moves a marketplace that points to Codimersa/orbita (3.0.1)", () => {
  const s = mergeSettings({ extraKnownMarketplaces: { codimersa: { source: { source: "github", repo: "Codimersa/orbita" } } } }, "spec-kit");
  assert.deepEqual(s.extraKnownMarketplaces.codimersa, { source: { source: "github", repo: "Codimersa/orbit" }, autoUpdate: true });
});

// --- The Postgres skills (neondatabase/postgres-skills), only for repos that use PostgreSQL

const POSTGRES_REPOS = {
  "the postgres package for Node": { "package.json": { dependencies: { postgres: "^3.4.0" } } },
  "Neon's serverless driver": { "package.json": { dependencies: { "@neondatabase/serverless": "^1.0.0" } } },
  "a Prisma schema with the postgresql provider": { "package.json": { devDependencies: { prisma: "^6.0.0" } }, "prisma/schema.prisma": 'datasource db {\n  provider = "postgresql"\n  url      = env("DATABASE_URL")\n}\n' },
  "pgx in go.mod": { "go.mod": "module x\n\ngo 1.23\n\nrequire github.com/jackc/pgx/v5 v5.7.0\n" },
  "the pg gem": { Gemfile: 'source "https://rubygems.org"\ngem "rails"\ngem "pg", "~> 1.5"\n' },
  "the PostgreSQL JDBC driver in pom.xml": { "pom.xml": "<project><dependencies><dependency><groupId>org.postgresql</groupId><artifactId>postgresql</artifactId></dependency></dependencies></project>" },
  "the PostgreSQL JDBC driver in Gradle": { "build.gradle.kts": 'dependencies {\n  runtimeOnly("org.postgresql:postgresql:42.7.4")\n}\n' },
  "Npgsql in a project file under src": { "App.sln": "", "src/Api/Api.csproj": '<Project><ItemGroup><PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" Version="9.0.0" /></ItemGroup></Project>' },
  "sqlx with the postgres feature": { "Cargo.toml": '[dependencies]\nsqlx = { version = "0.8", features = ["runtime-tokio", "postgres"] }\n' },
  "a postgres image in docker compose": { "docker-compose.yml": "services:\n  db:\n    image: postgres:17-alpine\n" },
};
for (const [what, files] of Object.entries(POSTGRES_REPOS)) {
  test(`analyze sees PostgreSQL from ${what}`, () => {
    assert.equal(analyze(repo(files)).database, "PostgreSQL");
  });
}

test("analyze doesn't call a repo PostgreSQL without a sign of it in its own files", () => {
  assert.equal(analyze(repo({ "package.json": { dependencies: { mysql2: "^3.0.0" } }, "docker-compose.yml": "services:\n  db:\n    image: postgres:17\n" })).database, "MySQL", "a driver says more than a compose file");
  assert.equal(analyze(repo({ "package.json": { devDependencies: { prisma: "^6.0.0" } }, "prisma/schema.prisma": 'datasource db {\n  provider = "mysql"\n}\n' })).database, "MySQL");
  assert.equal(analyze(repo({ "go.mod": "module x\n\ngo 1.23\n", "README.md": "We may move to postgres one day." })).database, null);
  assert.equal(analyze(repo({ "docker-compose.yml": "services:\n  cache:\n    image: redis:7\n" })).database, null);
  assert.equal(analyze(repo({ "App.sln": "", "node_modules/x/X.csproj": "Npgsql" })).database, null, "installed packages are not the repo's code");
});

test("mergeSettings declares the Postgres skills only for a repo that uses PostgreSQL", () => {
  const without = mergeSettings(null, "superpowers");
  assert.equal(without.extraKnownMarketplaces["postgres-skills"], undefined);
  assert.equal(without.enabledPlugins["postgres-best-practices@postgres-skills"], undefined);

  const s = mergeSettings(null, "superpowers", "postgres");
  assert.deepEqual(s.extraKnownMarketplaces["postgres-skills"], { source: { source: "github", repo: "neondatabase/postgres-skills", ref: POSTGRES_SKILLS.ref } });
  assert.equal(s.enabledPlugins["postgres-best-practices@postgres-skills"], true);
});

test("the Postgres skills are pinned to one commit, not to a branch that moves", () => {
  assert.match(POSTGRES_SKILLS.ref, /^[0-9a-f]{40}$/);
});

test("mergeSettings keeps what a repo already decided about the Postgres skills", () => {
  const mine = { source: { source: "github", repo: "neondatabase/postgres-skills", ref: "a".repeat(40) } };
  const s = mergeSettings({ extraKnownMarketplaces: { "postgres-skills": mine }, enabledPlugins: { "postgres-best-practices@postgres-skills": false } }, "superpowers", "postgres");
  assert.deepEqual(s.extraKnownMarketplaces["postgres-skills"], mine);
  assert.equal(s.enabledPlugins["postgres-best-practices@postgres-skills"], false, "a team that turned it off keeps it off");
});

test("a repo that uses PostgreSQL gets the Postgres skills in its settings and says so in its config", () => {
  const dir = repo({ "package.json": { dependencies: { pg: "^8.0.0" } } });
  const by = Object.fromEntries(plan(dir, analyze(dir), { devTool: "superpowers" }).map((i) => [i.path, i]));
  assert.equal(JSON.parse(by[".claude/orbit.json"].content).database, "postgres");
  assert.equal(JSON.parse(by[".claude/settings.json"].content).enabledPlugins["postgres-best-practices@postgres-skills"], true);
});

test("a repo without PostgreSQL gets no database in its config and no Postgres skills", () => {
  const dir = repo({ "package.json": { dependencies: { mysql2: "^3.0.0" } } });
  const by = Object.fromEntries(plan(dir, analyze(dir), { devTool: "superpowers" }).map((i) => [i.path, i]));
  assert.equal(JSON.parse(by[".claude/orbit.json"].content).database, "");
  assert.equal(JSON.parse(by[".claude/settings.json"].content).enabledPlugins["postgres-best-practices@postgres-skills"], undefined);
});

test("adopt says which database it found and that it declared the Postgres skills", () => {
  const out = run(["adopt", repo({ "package.json": { dependencies: { pg: "^8.0.0" } } }), "--dry-run"]);
  assert.match(out, /Base de datos:\s+PostgreSQL/);
  assert.match(out, /postgres-best-practices/);
  const other = run(["adopt", repo({ "go.mod": "module x\n\ngo 1.23\n" }), "--dry-run"]);
  assert.match(other, /Base de datos:\s+no detectado/);
  assert.doesNotMatch(other, /postgres-best-practices/);
});

test("mergeSettings turns on auto-update for Orbit's marketplace only", () => {
  const s = mergeSettings(null, "superpowers", "postgres");
  assert.equal(s.extraKnownMarketplaces.codimersa.autoUpdate, true);
  assert.equal("autoUpdate" in s.extraKnownMarketplaces.bmad, false, "BMAD's updates stay the team's call");
  assert.equal("autoUpdate" in s.extraKnownMarketplaces["postgres-skills"], false, "pinned to a commit");
});

test("mergeSettings turns on auto-update in a repo that was set up before", () => {
  const s = mergeSettings({ extraKnownMarketplaces: { codimersa: { source: { source: "github", repo: "Codimersa/orbit" } } } }, "spec-kit");
  assert.equal(s.extraKnownMarketplaces.codimersa.autoUpdate, true);
});

test("mergeSettings leaves auto-update as the repo decided: turned off, pinned to a ref, or a local folder", () => {
  const entry = (codimersa) => mergeSettings({ extraKnownMarketplaces: { codimersa } }, "spec-kit").extraKnownMarketplaces.codimersa;
  assert.equal(entry({ source: { source: "github", repo: "Codimersa/orbit" }, autoUpdate: false }).autoUpdate, false);
  assert.equal("autoUpdate" in entry({ source: { source: "github", repo: "Codimersa/orbit", ref: "orbit-v3.2.0" } }), false);
  assert.equal("autoUpdate" in entry({ source: { source: "directory", path: "/local" } }), false);
});

test("mergeSettings declares the OWASP security skills only for a repo that asks for them, pinned to a commit", () => {
  const without = mergeSettings(null, "superpowers");
  assert.equal(without.extraKnownMarketplaces["agent-security-playbook"], undefined);
  assert.equal(without.enabledPlugins["code-security-skills@agent-security-playbook"], undefined);

  const s = mergeSettings(null, "superpowers", "", "owasp");
  assert.deepEqual(s.extraKnownMarketplaces["agent-security-playbook"], { source: { source: "github", repo: "OWASP/secure-agent-playbook", ref: SECURITY_GUIDES.ref } });
  assert.match(SECURITY_GUIDES.ref, /^[0-9a-f]{40}$/, "a full commit, not a branch or a tag");
  assert.equal(s.enabledPlugins["code-security-skills@agent-security-playbook"], true);
  assert.equal(s.enabledPlugins["ai-security-skills@agent-security-playbook"], undefined, "only the code plugin");
});

test("mergeSettings keeps what a repo already decided about the security skills", () => {
  const mine = { source: { source: "github", repo: "OWASP/secure-agent-playbook", ref: "0000000000000000000000000000000000000000" } };
  const s = mergeSettings({ extraKnownMarketplaces: { "agent-security-playbook": mine }, enabledPlugins: { "code-security-skills@agent-security-playbook": false } }, "superpowers", "", "owasp");
  assert.deepEqual(s.extraKnownMarketplaces["agent-security-playbook"], mine);
  assert.equal(s.enabledPlugins["code-security-skills@agent-security-playbook"], false);
});

test("mergeSettings blocks the parts of the OWASP plugin the flow leaves alone, and nothing the flow uses", () => {
  assert.equal(mergeSettings(null, "superpowers").permissions, undefined, "no rules for a repo that didn't ask for the guides");

  const s = mergeSettings(null, "superpowers", "", "owasp");
  assert.deepEqual(s.permissions.deny, SECURITY_GUIDES.deny);
  const plugin = SECURITY_GUIDES.plugin.split("@")[0];
  for (const rule of SECURITY_GUIDES.deny) assert.match(rule, new RegExp(`^(Skill|Agent)\\(${plugin}:[a-z-]+\\)$`), "with the plugin's name in front: the short name doesn't block an agent");
  for (const left of ["secrets-scan", "api-security-review", "securability-engineering"]) assert.ok(SECURITY_GUIDES.deny.includes(`Skill(${plugin}:${left})`), left);
  for (const used of ["security-guidance", "code-review-security", "prd-securability-enhancement"]) assert.ok(!SECURITY_GUIDES.deny.includes(`Skill(${plugin}:${used})`), used);
});

test("mergeSettings adds each block once and keeps the repo's own permission rules", () => {
  const own = { permissions: { allow: ["Bash(npm test)"], deny: ["Read(./.env)", SECURITY_GUIDES.deny[0]] } };
  const s = mergeSettings(own, "superpowers", "", "owasp");
  assert.deepEqual(s.permissions.allow, ["Bash(npm test)"]);
  assert.deepEqual(s.permissions.deny, ["Read(./.env)", ...SECURITY_GUIDES.deny]);
  assert.deepEqual(mergeSettings(s, "superpowers", "", "owasp"), s, "a second run changes nothing");
  assert.deepEqual(own.permissions.deny, ["Read(./.env)", SECURITY_GUIDES.deny[0]], "the repo's object isn't changed in place");
});

test("mergeSettings leaves out a block the repo allows by name", () => {
  const wanted = SECURITY_GUIDES.deny[2];
  const s = mergeSettings({ permissions: { allow: [wanted] } }, "superpowers", "", "owasp");
  assert.deepEqual(s.permissions.deny, SECURITY_GUIDES.deny.filter((r) => r !== wanted));
  assert.deepEqual(s.permissions.allow, [wanted]);
});

test("plan adds the security check next to the flow's check, and leaves one that is already there", () => {
  const fresh = repo({ "package.json": { name: "x" } });
  const added = plan(fresh, analyze(fresh), { devTool: "superpowers" }).find((i) => i.path === ".github/workflows/orbit-security.yml");
  assert.equal(added.action, "create");
  assert.match(added.content, /^name: orbit-security$/m);

  const own = repo({ ".github/workflows/orbit-security.yml": "name: ours\n" });
  assert.equal(plan(own, analyze(own), { devTool: "superpowers" }).find((i) => i.path === ".github/workflows/orbit-security.yml").action, "skip");
});

test("adopt --security owasp writes the key and declares the plugin; without the flag it does neither", () => {
  const settings = (dir) => JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8"));
  const config = (dir) => JSON.parse(readFileSync(join(dir, ".claude", "orbit.json"), "utf8"));

  const plain = repo({ "package.json": { name: "x" } });
  run(["adopt", plain]);
  assert.equal(config(plain).security, "");
  assert.equal(config(plain).asvsLevel, 2);
  assert.equal(settings(plain).enabledPlugins["code-security-skills@agent-security-playbook"], undefined);

  const secured = repo({ "package.json": { name: "x" } });
  const out = run(["adopt", secured, "--security", "owasp"]);
  assert.equal(config(secured).security, "owasp");
  assert.equal(settings(secured).enabledPlugins["code-security-skills@agent-security-playbook"], true);
  assert.match(out, /code-security-skills/);
  assert.doesNotMatch(run(["adopt", plain, "--dry-run"]), /code-security-skills/);
});

test("adopt keeps the security plugin of a repo whose config already says owasp", () => {
  const dir = repo({ "package.json": { name: "x" }, ".claude/orbit.json": { security: "owasp" } });
  run(["adopt", dir]);
  const s = JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8"));
  assert.equal(s.enabledPlugins["code-security-skills@agent-security-playbook"], true);
});

test("adopt refuses a --security value it doesn't know", () => {
  const dir = repo({ "package.json": { name: "x" } });
  assert.throws(() => execFileSync("node", [CLI, "adopt", dir, "--security", "otra"], { encoding: "utf8", stdio: "pipe" }), /--security/);
  assert.equal(existsSync(join(dir, ".claude", "orbit.json")), false, "nothing written");
});

test("mergeSettings declares Trail of Bits' differential review only for a repo that asks for it, pinned to a commit", () => {
  const without = mergeSettings(null, "superpowers", "", "owasp");
  assert.equal(without.extraKnownMarketplaces.trailofbits, undefined);
  assert.equal(without.enabledPlugins["differential-review@trailofbits"], undefined);

  const s = mergeSettings(null, "superpowers", "", "", "trailofbits");
  assert.deepEqual(s.extraKnownMarketplaces.trailofbits, { source: { source: "github", repo: "trailofbits/skills", ref: SECURITY_REVIEW.ref } });
  assert.match(SECURITY_REVIEW.ref, /^[0-9a-f]{40}$/, "a full commit, not a branch or a tag");
  assert.deepEqual(Object.keys(s.enabledPlugins).filter((k) => k.endsWith("@trailofbits")), ["differential-review@trailofbits"], "one plugin of that marketplace's many");
  assert.equal(s.enabledPlugins["differential-review@trailofbits"], true);
  assert.equal(s.permissions, undefined, "no rule approves the skill for the team: each person is asked when it starts");
});

test("mergeSettings keeps what a repo already decided about the differential review", () => {
  const mine = { source: { source: "github", repo: "trailofbits/skills", ref: "0000000000000000000000000000000000000000" } };
  const s = mergeSettings({ extraKnownMarketplaces: { trailofbits: mine }, enabledPlugins: { "differential-review@trailofbits": false } }, "superpowers", "", "", "trailofbits");
  assert.deepEqual(s.extraKnownMarketplaces.trailofbits, mine);
  assert.equal(s.enabledPlugins["differential-review@trailofbits"], false);
});

test("adopt --security-review trailofbits writes the key and declares the plugin, on its own or next to the OWASP guides", () => {
  const settings = (dir) => JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8"));
  const config = (dir) => JSON.parse(readFileSync(join(dir, ".claude", "orbit.json"), "utf8"));

  const plain = repo({ "package.json": { name: "x" } });
  run(["adopt", plain]);
  assert.equal(config(plain).securityReview, "");
  assert.equal(settings(plain).enabledPlugins["differential-review@trailofbits"], undefined);

  const deep = repo({ "package.json": { name: "x" } });
  const out = run(["adopt", deep, "--security-review", "trailofbits"]);
  assert.equal(config(deep).securityReview, "trailofbits");
  assert.equal(config(deep).security, "", "the two keys don't depend on each other");
  assert.equal(settings(deep).enabledPlugins["differential-review@trailofbits"], true);
  assert.equal(settings(deep).enabledPlugins["code-security-skills@agent-security-playbook"], undefined);
  assert.match(out, /differential-review/);
  assert.doesNotMatch(run(["adopt", plain, "--dry-run"]), /differential-review/);

  const both = repo({ "package.json": { name: "x" } });
  run(["adopt", both, "--security", "owasp", "--security-review", "trailofbits"]);
  assert.equal(settings(both).enabledPlugins["differential-review@trailofbits"], true);
  assert.equal(settings(both).enabledPlugins["code-security-skills@agent-security-playbook"], true);
  assert.deepEqual(settings(both).permissions.deny, SECURITY_GUIDES.deny);
});

test("adopt keeps the differential review of a repo whose config already asks for it", () => {
  const dir = repo({ "package.json": { name: "x" }, ".claude/orbit.json": { securityReview: "trailofbits" } });
  run(["adopt", dir]);
  const s = JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8"));
  assert.equal(s.enabledPlugins["differential-review@trailofbits"], true);
});

test("adopt refuses a --security-review value it doesn't know", () => {
  const dir = repo({ "package.json": { name: "x" } });
  assert.throws(() => execFileSync("node", [CLI, "adopt", dir, "--security-review", "otra"], { encoding: "utf8", stdio: "pipe" }), /--security-review/);
  assert.equal(existsSync(join(dir, ".claude", "orbit.json")), false, "nothing written");
});
