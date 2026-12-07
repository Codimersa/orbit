# Órbita (`orbita`)

*Organiza personas, agentes y herramientas alrededor de cada historia.*

Claude Code plugin for Codimersa's AI-assisted delivery flow, called `ai-flow` until version 1.18.2. Repos and machines set up under the old name keep working; `/orbita:setup` renames their files. POs and PMs turn an idea into stories in Azure Boards with BMAD; devs implement each story with TDD using Superpowers or Spec Kit, and open the pull request on GitHub.

## Commands

| Command | Who | What it does |
|---|---|---|
| `/orbita:setup [po\|dev\|lead] [superpowers\|spec-kit]` | Everyone, once | Asks the role and checks only what that role needs on this machine: a PO gets the board connection and BMAD, with no GitHub; a dev gets `gh`, repo access and the dev tool, with no BMAD. For a tech lead it also prepares the repo: creates `.claude/orbita.json`, initializes BMAD, declares the plugins and adds the GitHub check. Also switches the dev tool. The role is remembered per person in `~/.claude/orbita.user.json` and never blocks a command. |
| `/orbita:context [status\|write]` | PO / PM, anyone | Brings the project's context from the wiki to a local read-only copy (`.orbita/wiki/`): the context page, the ideas and the epics' documents, with an index and what changed since last time. The copy needs the Azure CLI session; without it the skills read the wiki directly and keep no copy. `write` helps the PO write or update the context page. The wiki is the source; nothing is synced back. |
| `/orbita:map [status\|module]` | Tech lead | Analyzes the code and writes the project's reference in the wiki (`/Referencia`): what the system already does, by capability and state; how it's built; data and integrations; and what is unfinished or missing, each statement with its evidence in the code. Later runs update only what changed since the commit on the map. Run it after adopting a repo and after each epic. `idea`, `create-epic` and `take-task` read it. |
| `/orbita:idea [title, text or wiki page]` | PO / PM | Saves an idea in the wiki even when it isn't finished: what is known, and a list of what's still to define. Resumes it later, checks it against the project's context and marks it ready when nothing is pending. Creates nothing in Boards. |
| `/orbita:create-epic <idea or wiki page>` | PO / PM | Reads the idea (text or a page in the project wiki), runs PRD → design → architecture → stories with BMAD, publishes the approved documents to the wiki and the stories to Boards in the draft state. |
| `/orbita:assign <id> [person]` | PO | Releases a story or bug to the devs without opening Boards: checks it against the contract, moves it from draft to ready and assigns it to a person, after the PO's "yes". Works only on a machine set up with the PO role (`/orbita:setup po`); the guard blocks it anywhere else. |
| `/orbita:take-task <id>` | Dev | Reads the work item (story or bug), takes it, plans and implements with TDD (Superpowers or Spec Kit), creates one Task per acceptance criterion and opens the PR. |
| `/orbita:sync` | Dev | Finds your in-progress stories and bugs whose PR is already merged and moves them all to pending acceptance, with a comment for the PO. |
| `/orbita:check-docs [file or folder]` | Dev or tech lead | Diagnoses whether `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` and the README still match the project (commands, paths, versions, structure) and whether they agree with each other. Reports each fault with its evidence; fixes only what you approve. Works in any repo. |

## Installation

```
/plugin marketplace add codimersa/ia-plugins
/plugin install orbita@codimersa
```

The plugin ships the Azure DevOps MCP for the `codimersa` organization; the first call opens the Microsoft sign-in (use the work account). It runs on macOS, Windows and Linux and needs only Node 20 or later. If the Azure CLI is installed and signed in (`az login --allow-no-subscriptions`, once; plain `az login` drops the session of an account with no Azure subscriptions), the plugin uses that session and no browser opens; otherwise it signs in with the browser on every start. On Linux with no display the Azure CLI session is the only choice. `ORBITA_ADO_AUTH` chooses the sign-in on any platform. Then, in the working repo, run `/orbita:setup`. It tells you what's missing: BMAD, Superpowers or Spec Kit, `gh`, the GitHub check and the engineering rules.

## CLI

`cli/codimersa-ia.mjs` in this marketplace repo prepares a repo without opening Claude Code. It shares the templates in `references/`.

- `codimersa-ia new <name>`: creates a new repo with the flow's files and a first commit (`--github` also creates the private GitHub repo).
- `codimersa-ia adopt [path]`: analyzes an existing repo (stack, test/lint/build commands, migrations, CI, ADRs), adds the flow's files and prefills the engineering rules with what it found. `--dry-run` only reports.

It can't read Azure Boards, so it leaves the project's states for `/orbita:setup`.

## Configuration

- `.claude/orbita.json`: team configuration, committed. Project, states, dev tool and paths to the contract, rules and graph. Template: `references/config-example.json`.
- `wiki` in `.claude/orbita.json`: the project wiki's name and the `/Ideas` and `/Epicas` paths. Empty name = no wiki; documents stay in `_bmad-output/`.
- `.claude/orbita.local.json`: personal preference (`devTool`), not committed. Useful for comparing tools in the pilot.
- `references/story-contract.md`: default story contract. The one in force is the wiki page `wiki.contractPath` (default `/Contrato-de-historias`); without it, the repo's file; without that, this default.
- `references/engineering-rules-template.md`: starting point for the repo's engineering rules; the team fills in the `TODO`s.
- `hooks/guard.mjs`: hook that blocks the agent from moving a story to `ready` or `closed` (Tasks are allowed) and from writing `Fixes AB#` in commits or PRs, and tells it when the board didn't keep a state change. Active only in repos with `.claude/orbita.json`. Tests: `hooks/guard.test.mjs`.
- `testCommand` in `.claude/orbita.json`: the command that runs the whole test suite. With it set, the guard blocks `gh pr create` until it has passed on the current code (any file change after the run means running it again). Empty = no gate.
- `mcp/azure-devops.mjs`: starts the Azure DevOps MCP on macOS, Windows and Linux (`plugin.json` → `mcpServers` runs it with `node`). The server is pinned to a version and limited to the `core`, `work`, `work-items`, `wiki` and `search` domains. To upgrade it, change the version in that file and test the three skills. Optional environment variables: `ORBITA_ADO_AUTH` (`interactive`, `azcli`, `env`, `envvar`, `pat`) and `ORBITA_ADO_TENANT`. Tests: `mcp/azure-devops.test.mjs`.
- `graph` in `.claude/orbita.json` (default `graphify-out/`): the code graph built with [Graphify](https://pypi.org/project/graphifyy/) (`uv tool install graphifyy`). Optional. When `graphify` is installed, `take-task` and `create-epic` update it and query it before planning; it's local to each dev and not committed.
- `references/orbita-checks.yml`: GitHub Actions check that requires `AB#<id>` and blocks closing keywords.

Azure Boards and GitHub setup: see `docs/azure-boards-github-setup.md` in this marketplace repo.
