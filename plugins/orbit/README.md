# Orbit (`orbit`)

*Organiza personas, agentes y herramientas alrededor de cada historia.*

Claude Code plugin for Codimersa's AI-assisted delivery flow. POs and PMs turn an idea into stories in Azure Boards with BMAD; devs implement each story with TDD and Uncle Bob's `ub-mode` discipline using Superpowers or Spec Kit, and open the pull request on GitHub. Interfaces follow the repo's `DESIGN.md`.

## Commands

| Command | Who | What it does |
|---|---|---|
| `/orbit:setup [po\|dev\|lead] [superpowers\|spec-kit]` | Everyone, once | Asks the role and checks only what that role needs on this machine: a PO gets the board connection and BMAD, with no GitHub; a dev gets `gh`, repo access and the dev tool, with no BMAD. For a tech lead it also prepares the repo: creates `.claude/orbit.json`, initializes BMAD, declares the plugins and adds the GitHub check. Also switches the dev tool. The role is remembered per person in `~/.claude/orbit.user.json` and never blocks a command. |
| `/orbit:context [status\|write]` | PO / PM, anyone | Brings the project's context from the wiki to a local read-only copy (`.orbit/wiki/`): the context page, the ideas and the epics' documents, with an index and what changed since last time. The copy needs the Azure CLI session; without it the skills read the wiki directly and keep no copy. `write` helps the PO write or update the context page. The wiki is the source; nothing is synced back. |
| `/orbit:map [status\|module]` | Tech lead | Analyzes the code and writes the project's reference in the wiki (`/Referencia`): what the system already does, by capability and state; how it's built; data and integrations; and what is unfinished or missing, each statement with its evidence in the code. Later runs update only what changed since the commit on the map. Run it after adopting a repo and after each epic. `idea`, `create-epic` and `take-task` read it. |
| `/orbit:idea [title, text or wiki page]` | PO / PM | Saves an idea in the wiki even when it isn't finished: what is known, and a list of what's still to define. Resumes it later, checks it against the project's context and marks it ready when nothing is pending. Creates nothing in Boards. |
| `/orbit:create-epic <idea or wiki page>` | PO / PM | Reads the idea (text or a page in the project wiki), runs PRD → design → architecture → stories with BMAD, publishes the approved documents to the wiki, with the design's HTML screens as attachments, and the stories to Boards in the draft state. |
| `/orbit:assign <id> [person]` | PO | Releases a story or bug to the devs without opening Boards: checks it against the contract, moves it from draft to ready and assigns it to a person, after the PO's "yes". Works only on a machine set up with the PO role (`/orbit:setup po`); the guard blocks it anywhere else. |
| `/orbit:take-task <id>` | Dev | Reads the work item (story or bug), takes it, plans and implements with TDD (Superpowers or Spec Kit), creates one Task per acceptance criterion and opens the PR. |
| `/orbit:ub-mode` | Dev | Uncle Bob's engineering principles ([unclebob/ub-mode](https://github.com/unclebob/ub-mode), MIT, vendored at a fixed commit), adapted to the flow: make it work (TDD, domain model, boundary checks), make it right (root causes, behavior tests, refactoring; CRAP, duplication and mutation gates with `crapper`, `dryer` and `mutator` when installed), and practice. `take-task` loads it for every story. |
| `/orbit:sync` | Dev | Finds your in-progress stories and bugs whose PR is already merged and moves them all to pending acceptance, with a comment for the PO. |
| `/orbit:check-docs [file or folder]` | Dev or tech lead | Diagnoses whether `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` and the README still match the project (commands, paths, versions, structure) and whether they agree with each other. Reports each fault with its evidence; fixes only what you approve. Works in any repo. |

## Installation

```
/plugin marketplace add Codimersa/orbit
/plugin install orbit@codimersa
```

The plugin ships the Azure DevOps MCP for the `codimersa` organization; the first call opens the Microsoft sign-in (use the work account). It runs on macOS, Windows and Linux and needs only Node 20 or later. If the Azure CLI is installed and signed in (`az login --allow-no-subscriptions`, once; plain `az login` drops the session of an account with no Azure subscriptions), the plugin uses that session and no browser opens; otherwise it signs in with the browser on every start. On Linux with no display the Azure CLI session is the only choice. `ORBIT_ADO_AUTH` chooses the sign-in on any platform. Then, in the working repo, run `/orbit:setup`. It tells you what's missing: BMAD, Superpowers or Spec Kit, `gh`, the GitHub check and the engineering rules.

## CLI

`cli/codimersa-ia.mjs` in this marketplace repo prepares a repo without opening Claude Code. It shares the templates in `references/`.

- `codimersa-ia new <name>`: creates a new repo with the flow's files and a first commit (`--github` also creates the private GitHub repo).
- `codimersa-ia adopt [path]`: analyzes an existing repo (stack, test/lint/build commands, migrations, CI, ADRs), adds the flow's files and prefills the engineering rules with what it found. `--dry-run` only reports.

It can't read Azure Boards, so it leaves the project's states for `/orbit:setup`.

## Configuration

- `.claude/orbit.json`: team configuration, committed. Project, states, dev tool and paths to the contract, rules and graph. Template: `references/config-example.json`.
- `wiki` in `.claude/orbit.json`: the project wiki's name and the `/Ideas` and `/Epicas` paths. Empty name = no wiki; documents stay in `_bmad-output/`.
- `.claude/orbit.local.json`: personal preference (`devTool`), not committed. Useful for comparing tools in the pilot.
- `references/story-contract.md`: default story contract. The one in force is the wiki page `wiki.contractPath` (default `/Contrato-de-historias`); without it, the repo's file; without that, this default.
- `design` in `.claude/orbit.json` (optional, default `DESIGN.md`): the repo's design system in the [DESIGN.md format](https://github.com/google-labs-code/design.md). `references/DESIGN.md` is the skeleton `/orbit:setup lead` copies for repos with an interface; every undecided value is `TODO`, so `npx @google/design.md lint` fails until the team defines it. The first epic with an interface defines it in `create-epic`; `take-task` uses only its tokens and components. Tests: `references/references.test.mjs`.
- `~/.claude/orbit-tools/`: where each dev clones `ub-mode`'s quality tools (`crapper`, `dryer`, `mutator`; Clojure, Java, Go, TypeScript, Rust, Python and Swift). Optional. Their reports go to `.metrics/`, which is git-ignored.
- `references/engineering-rules-template.md`: starting point for the repo's engineering rules; the team fills in the `TODO`s.
- `scripts/wiki-attach.mjs`: uploads an epic's approved design files (HTML screens, images, PDF; up to 19 MB each) to the wiki as attachments, byte for byte, and a PNG capture of each HTML when the machine has Chrome, Edge or Chromium. `create-epic` runs it and links the result under `## Pantallas` in the epic's `Diseno UX` page. A name carries the content's id, so nothing is sent twice and nothing is replaced. `scripts/wiki-pull.mjs` (`/orbit:context`, and `take-task` for a story with screens) brings them to `.orbit/wiki/.attachments/`. Both need the Azure CLI session. Tests: `scripts/wiki-attach.test.mjs`, `scripts/wiki-pull.test.mjs`.
- `hooks/guard.mjs`: hook that blocks the agent from moving a story to `ready` or `closed` (Tasks are allowed) and from writing `Fixes AB#` in commits or PRs, and tells it when the board didn't keep a state change. Active only in repos with `.claude/orbit.json`. Tests: `hooks/guard.test.mjs`.
- `database` in `.claude/orbit.json` (optional): `postgres` when the repo's code talks to PostgreSQL; empty otherwise. `codimersa-ia adopt` and `/orbit:setup lead` detect it from the repo's own files (a driver in the dependencies, a Prisma schema, a `postgres` image in a compose file). With `postgres`, they declare the `postgres-best-practices` plugin of [neondatabase/postgres-skills](https://github.com/neondatabase/postgres-skills) (Apache-2.0; one skill, no hooks or servers) in the repo's `.claude/settings.json`, pinned to one commit that was read; `create-epic` gives its guides to the architect and `take-task` reads them for a story that changes the schema or writes SQL. The repo's engineering rules win over it. A commit as the marketplace's `ref` needs Claude Code 2.1.324 or later.
- Updates: the repo's `.claude/settings.json` declares the `codimersa` marketplace with `"autoUpdate": true`, so Claude Code looks for a new version of Orbit after a session starts and loads it on the next launch. Without it, a version arrives only by hand: `claude plugin marketplace update codimersa`, then `claude plugin update orbit@codimersa`, then a restart. A repo that sets `"autoUpdate": false`, pins a `ref` or reads a local folder keeps its choice.
- `testCommand` in `.claude/orbit.json`: the command that runs the whole test suite. With it set, the guard blocks `gh pr create` until it has passed on the current code (any file change after the run means running it again). Empty = no gate.
- `mcp/azure-devops.mjs`: starts the Azure DevOps MCP on macOS, Windows and Linux (`plugin.json` → `mcpServers` runs it with `node`). The server is pinned to a version and limited to the `core`, `work`, `work-items`, `wiki` and `search` domains. To upgrade it, change the version in that file and test the three skills. Optional environment variables: `ORBIT_ADO_AUTH` (`interactive`, `azcli`, `env`, `envvar`, `pat`) and `ORBIT_ADO_TENANT`. Tests: `mcp/azure-devops.test.mjs`.
- `graph` in `.claude/orbit.json` (default `graphify-out/`): the code graph built with [Graphify](https://pypi.org/project/graphifyy/) (`uv tool install graphifyy`). Optional. When `graphify` is installed, `take-task` and `create-epic` update it and query it before planning; it's local to each dev and not committed.
- `references/orbit-checks.yml`: GitHub Actions check that requires `AB#<id>` and blocks closing keywords.

Azure Boards and GitHub setup: see `docs/azure-boards-github-setup.md` in this marketplace repo.

The plugin had other names before 3.0.0. Repos and machines set up then keep working, and `/orbit:setup` renames their files: see `docs/migrar-a-orbit.md` in this marketplace repo.
