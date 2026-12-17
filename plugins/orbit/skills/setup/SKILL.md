---
name: setup
description: Sets up Orbit (the AI delivery flow, formerly orbita and ai-flow), for the person and for the repo. Asks the role first (PO/PM, dev or tech lead) and checks only what that role needs on this machine, with the next step for each missing piece. For a tech lead it also prepares the repo, creating .claude/orbit.json (Azure Boards project, states, dev tool), initializing BMAD, declaring the plugins and adding the GitHub check. Use when someone says "set up the flow", "what do I need to install", "I'm new, get me ready", "switch to spec kit / superpowers", or when create-epic or take-task can't find the configuration.
argument-hint: "[po | dev | lead] [superpowers | spec-kit]"
---

# Set up Orbit: the person and the repo

Talk to the user in their language (the team works in Spanish). Ask questions with the question tool (AskUserQuestion), in one short batch, not one at a time.

**Azure DevOps tool names.** This plugin ships the Azure DevOps MCP, so its tools are named `mcp__plugin_orbit_azure-devops__<tool>`. If the repo also configures it in `.mcp.json`, they appear as `mcp__azure-devops__<tool>`. Below they are written as `mcp__azure-devops__<tool>`: use whichever prefix is available, with the same tool name and parameters.

This plugin is the only interface to the flow: users should never have to run `/bmad setup`, `specify init` or edit config files by hand.

## 0. Who is setting up

There are three roles, and each one needs different things. Asking first keeps a PO from being told to install developer tools, and a dev from being walked through the board's configuration.

| Role | Who | What this skill does for them |
|---|---|---|
| `po` | PO or PM: writes epics and stories, approves and closes them in Boards. | Section "PO or PM" below. Checks their machine; never changes the repo's configuration. |
| `dev` | Implements stories and opens pull requests. | Section "Dev" below. Checks their machine and their access; changes only their personal preference. |
| `lead` | Tech lead: prepares a repo for the team, once. | Steps 1 to 5, everything. |

1. **From the arguments:** `$ARGUMENTS` may carry a role (`po`, `pm` = `po`, `dev`, `lead`) and a tool (`superpowers`, `spec-kit`), in any order.
2. **Saved:** otherwise read `role` from the person's own file, `~/.claude/orbit.user.json` (on Windows, `%USERPROFILE%\.claude\orbit.user.json`). It's per person and per machine, outside any repo.
3. **Ask:** otherwise ask with the question tool, with the three rows above as options, in plain words. If the person can't be asked, go on as `lead`.

Save the role in that file (`{ "role": "<role>" }`, keeping any other key; create the `.claude` folder if it isn't there) when it came from the arguments or from the question, and say in one line which role you're using and that `/orbit:setup <role>` changes it.

The role only chooses what this skill checks and explains. It never blocks a command: a dev who also writes epics can run `create-epic` without changing anything.

**If the repo isn't set up** (`.claude/orbit.json` is missing or incomplete) and the role is `po` or `dev`: check their machine anyway, then say the repo still needs its one-time setup by the tech lead. If the person says they are the one preparing this repo, continue with steps 1 to 5 as `lead` for this run, without changing the saved role.

### PO or PM

Talk without technical words: no "MCP", "CLI" or "hook" unless you explain it in the same sentence; call things by what they do ("the connection to Azure Boards"). Commands and the board's state names stay as they are written. Skip the actions of steps 1 to 4b, but read `.claude/orbit.json`. A tool in the arguments (`superpowers`, `spec-kit`) means nothing for this role: ignore it. Don't create or change `.claude/orbit.json`, `.claude/settings.json`, the contract, the rules or the GitHub check.

Check only this, and report it as a short list of "ready" and "what you need to do" (a list, not step 5's table), one concrete step per missing item. This list and the ending below are the whole report:

1. **Connection to Azure Boards**: `core_list_projects` responds and the configured `project` is in the list. If it doesn't respond, the step is "sign in with your work account when the browser opens, then restart Claude Code"; if it still fails, check `node --version` (20 or later) and say Node.js is what's missing. Leave out the rest of that row of step 5; mention the Azure CLI only if they complain about signing in every time.
2. **BMAD** (the tool that helps them write the PRD and the stories): check the "BMAD" row of step 5, and install what is missing for them. A PO shouldn't have to know what a marketplace is, so don't hand them commands: say in one sentence what you'll install and why, ask for one "yes" for all of it, and run it yourself.
   - **The BMAD plugins are missing** (the `bmad-agent-po` and `bmad-agent-pm` skills aren't available): run `claude plugin marketplace add bmad-code-org/bmad-plugins` (skip it if `claude plugin marketplace list` already shows `bmad`), then `claude plugin install bmad-core-tools@bmad` and `claude plugin install bmad-method@bmad`. Add nothing to those commands: if one stops to ask for a confirmation, show them what it asks and let them answer. Plugins start working in the next session: finish the rest of this check, then tell them to restart Claude Code and run `/orbit:setup` again, which will continue from here.
   - **`uv` is missing** (`command -v uv` fails; BMAD runs on it): install it with the machine's package manager, in the same "yes": `brew install uv` on macOS when `brew` exists, `winget install --id astral-sh.uv -e` on Windows. With no package manager, don't download an installer yourself: say BMAD needs one more program and that the tech lead or IT can install it (name `uv`), and go on.
   - **The plugins are there but `_bmad/` isn't**: do step 3 with them (it's where they answer BMAD's questions).
   - If a command fails, don't retry in a loop and don't look for another way: show the message in plain words, say who can help (the tech lead), and go on with the rest of the check.
   - Installing these changes only their machine. If it would change a file the team commits (`.claude/settings.json`), leave that file as it was and tell the tech lead's step instead.
3. **New versions of Orbit**: check the "Orbit's updates" row of step 5. If it's on, say new versions arrive on their own and are there the next time they open Claude Code. If it isn't, say the tech lead turns it on for the whole team with `/orbit:setup lead`, and offer to bring the latest version now: with their "yes", run `claude plugin marketplace update codimersa` and then `claude plugin update orbit@codimersa` yourself (both change only their machine), and tell them to restart Claude Code if the second one says it updated.
4. **The project's board and wiki**, read from `.claude/orbit.json`: tell them the project name, and where ideas are written (`wiki.ideasPath`) if there is a wiki. With no wiki (`wiki.name` empty), say ideas are given as text to `create-epic`.

Don't check or mention `gh`, GitHub accounts, the git identity, Superpowers, Spec Kit, the test command, the GitHub check or the code graph. A PO doesn't need a GitHub account to use this flow.

End with what is theirs:

- `/orbit:context`: brings what the project already knows (its context page, ideas and epics) from the wiki, to start from there.
- `/orbit:idea [title]`: saves an idea in the wiki even if it isn't finished, and continues it later.
- `/orbit:create-epic <idea or wiki page>`: from a finished idea to stories in Boards, with their approval at each stage.
- `/orbit:add-story <epic> <what was left out>`: more stories for an epic that already exists, without planning it again.
- `/orbit:refine <id> [what to change]`: changes a story or an epic's documents that are already published, and keeps the wiki and the board saying the same thing.
- `/orbit:assign <id> [person]`: releases a story to the devs (moves it to `ready`) and assigns it, without opening Boards. It works because this machine has the PO role.
- Only they do it: move a story to `ready` when a dev should take it (in Boards or with the command above), and to `closed` after testing it (in Boards). Use the board's real state names from the configuration.

### Dev

Read `.claude/orbit.json` and `.claude/orbit.local.json`, then skip steps 2, 3, 4 and 4b, except what's named here. Don't change any file the team commits (`.claude/orbit.json`, `.claude/settings.json`, `.mcp.json`, `.gitignore`, `.graphifyignore`): if one of them needs a change, say so for the tech lead.

Check only these rows of step 5: Azure DevOps MCP (check Node only if it doesn't respond); GitHub CLI; Git identity; Superpowers or Spec Kit (the one in `devTool`, taking `.claude/orbit.local.json` first; with Spec Kit, its constitution row too); Test gate; Postgres skills; Security guides; Deep security review; Secrets scanner; Orbit's updates; Code graph. And three things of their own, as three more rows of the same table:

1. **Access to the repo on GitHub**: `gh repo view <repository> --json viewerPermission` shows `WRITE` or more. This is what tells whether the active `gh` account is the right one: `gh auth status` succeeds with any account. If the permission is lower or the repo isn't found and `gh auth status` lists another account, the step is `gh auth switch --user <the other account>`; they run it. With a single account, they ask for access to the repo.
2. **The team's rules**: the `rules` file exists; tell them to read it before the first story. If it still has `TODO` markers, say the tech lead hasn't finished it.
3. **Quality tools of `ub-mode`** (optional): `take-task` follows this plugin's `ub-mode` skill, Uncle Bob's principles, and uses three of his tools when they are installed: `crapper` (complexity and coverage), `dryer` (duplication) and `mutator` (mutation testing). Check whether `~/.claude/orbit-tools/crapper/crapper`, `.../dryer/dryer` and `.../mutator/mutator` exist. They support Clojure, Java, Go, TypeScript, Rust, Python and Swift: look at the repo's main language, and if it isn't one of those, say the tools don't apply to this repo and leave the row as "not applicable". Otherwise, if any is missing, explain in one sentence what they do and that they need `git` and Python 3, and offer to install them with one "yes": `git clone https://github.com/unclebob/<tool>.git ~/.claude/orbit-tools/<tool>` for each missing one (`mutator` needs `crapper` next to it, which this layout gives). Their first run creates their own Python environment; don't run them now. Installing them changes only the dev's machine. If they already exist, offer `git -C ~/.claude/orbit-tools/<tool> pull` to update them.

If the arguments carry a tool, treat it as their personal preference: save it in `.claude/orbit.local.json` and check that tool. If `graphify` is installed: bring the graph up to date when it exists, offer to build it when it doesn't (step 4b's commands; the graph is local to their machine). Leave the rest of step 4b to the tech lead.

Don't check or mention BMAD: a dev doesn't need it to take stories.

If the repo has a design file (the `design` path, default `DESIGN.md`), tell them `take-task` uses it for every story with an interface; if it still has `TODO`, say the design system isn't defined yet.

The report is: the line with the role, the table, and then what is theirs: `/orbit:take-task <id>` for a story, `/orbit:take-epic <id>` for every released story of an epic, `/orbit:sync` after a merge, and `/orbit:check-docs`; and the two things the plugin won't let the agent do (move a story to `ready` or `closed`, with the board's real state names, and write `Fixes AB#`).

### Tech lead

Steps 1 to 5 below, all of them.

## 0b. Files from before the rename

This plugin was called `orbita` (versions 2.x) and, before that, `ai-flow`. A machine or a repo set up then still has files with one of those names; the plugin reads them, so nothing is broken, but they should be renamed once. Check for them before anything else and say what you found in one line.

**The person's file, any role:** if `~/.claude/orbit.user.json` doesn't exist and `~/.claude/orbita.user.json` or `~/.claude/ai-flow.user.json` does, rename it (it holds only their role; with both, take `orbita.user.json` and delete the other). Say you did.

**The repo's files, `lead` only** (for `po` and `dev`, say the tech lead needs to run `/orbit:setup lead` once, and go on reading the old files):

Each row's old name is `orbita` or `ai-flow`, whichever the repo has (`<old>` below). If a repo has both, the `orbita` one is the one in force: move it and delete the `ai-flow` one with the same "yes".

| Old | New | How |
|---|---|---|
| `.claude/<old>.json` | `.claude/orbit.json` | `git mv` |
| `.github/workflows/<old>-checks.yml` | `.github/workflows/orbit-checks.yml` | `git mv`, then replace its content with `${CLAUDE_PLUGIN_ROOT}/references/orbit-checks.yml` |
| `"<old>@codimersa": true` in `.claude/settings.json` | `"orbit@codimersa": true` | Edit the key; keep everything else |
| `.claude/<old>.local.json` and `.<old>/` in `.gitignore` | `.claude/orbit.local.json` and `.orbit/` | Edit the lines |
| `.claude/<old>.local.json` (theirs, not committed) | `.claude/orbit.local.json` | Rename |
| `.<old>/` (the local copy of the wiki) | `.orbit/` | Delete the old folder only with their "yes"; `/orbit:context` brings it again |
| `"repo": "Codimersa/ia-plugins"` or `"Codimersa/orbita"` under `extraKnownMarketplaces.codimersa` in `.claude/settings.json` | `"repo": "Codimersa/orbit"` | Edit the value (the marketplace repo was renamed on GitHub; the old name only works through GitHub's redirect) |

Show the list of what will change and ask for one "yes" before touching the repo. Don't commit: the changes stay for the tech lead to review and open as a pull request. Then say the two things only they can do:

- **Branch protection on GitHub**: the required check is now called `orbit-checks`. Until they change it in the repo's settings, pull requests wait for a check named `<old>-checks` that no longer runs.
- **Each person on the team** installs the plugin under its new name (`/plugin install orbit@codimersa`) and runs `/orbit:setup` once.

Work items already in Boards keep their `orbita` or `ai-flow` tag: don't retag them. The Azure DevOps process keeps its name (`Scrum-AIFlow` or the one the team chose).

## 1. Read what already exists

- `.claude/orbit.json`: the team configuration, committed to the repo.
- `.claude/orbit.local.json`: a dev's personal preference, **not** committed. It may only contain `devTool`.
- The template is `${CLAUDE_PLUGIN_ROOT}/references/config-example.json`.

If the current folder is not a git repo, say so and offer to create one (`git init -b main`) before continuing.

If `$ARGUMENTS` carries `superpowers` or `spec-kit` and no role, **and** `.claude/orbit.json` already exists, the user only wants to switch tools. For a saved role of `dev`, it's their personal preference (section "Dev"). Otherwise ask whether the change is for the whole team (`orbit.json`) or only for them (`orbit.local.json`), save it, check the tool (step 5) and stop. If there is no configuration yet, run the full setup and use that value as `devTool`.

## 2. Complete the team configuration

If `.claude/orbit.json` is missing, create it from the template. If it exists but is incomplete (the `codimersa-ia` CLI writes it without the board's data: empty `project`, `workItemTypes.story`, `states`, `taskStates` or `wiki.name`), keep what it has and do only the steps below whose values are missing:

1. **Project**: call `mcp__azure-devops__core_list_projects` and ask which one to use. If the MCP doesn't respond, go to step 5.
2. **Repository and base branch**: infer them from `git remote get-url origin` (must be a github.com remote) and `git symbolic-ref refs/remotes/origin/HEAD`; confirm with the user. If there is no remote yet, leave `repository` empty and flag it in the summary.
3. **Work item types**: detect the process. Call `mcp__azure-devops__wit_backlog`, action `list`, and read the types of the `Microsoft.RequirementCategory` level: `Product Backlog Item` (Scrum), `User Story` (Agile) or `Issue` (Basic). Save it as `workItemTypes.story`; `workItemTypes.task` is `Task`. **Bugs:** if the project has a `Bug` type, ask whether devs will take bugs with this flow. If yes, read its states (`get_type`): it must have the same `ready`, `inProgress`, `pendingAcceptance` and `closed` states as the story type. If it does, save `workItemTypes.bug` = `Bug`; if not, leave it empty and say which states are missing on Bug (the PO adds them in the process, same as for stories).
4. **States**: read the real states of both types with `mcp__azure-devops__wit_work_item`, action `get_type`, and map them to the keys `draft`, `ready`, `inProgress`, `blocked` (optional), `pendingAcceptance`, `closed` and, for tasks, `taskStates.todo`, `taskStates.inProgress`, `taskStates.done`. Confirm the mapping with the user. Names must match exactly. If the story type lacks a state the flow needs (usually `ready` and `pendingAcceptance`), say so and point to the guide in the plugin's repo (`https://github.com/Codimersa/orbit/blob/main/docs/azure-boards-github-setup.md`); don't save a state that doesn't exist.
5. **Tasks**: ask whether `take-task` should create child Tasks from the approved plan (`createTasks`, default `true`).
6. **Wiki**: call `mcp__azure-devops__wiki`, action `list_wikis`, with the project. If there is a project wiki (`type` `projectWiki`), save its `name` in `wiki.name` and confirm `wiki.contextPath` (`/Contexto`), `wiki.referencePath` (`/Referencia`), `wiki.ideasPath` (`/Ideas`) and `wiki.epicsPath` (`/Epicas`). The story contract lives at `wiki.contractPath` (default `/Contrato-de-historias`; add the key only if the team chose another path). If there is none, leave `wiki.name` empty and say how to create it: *Overview → Wiki → Create project wiki* (the MCP can't create it). Without a wiki the flow still works; documents stay in `_bmad-output/`.
7. **Dev tool**: `superpowers` or `spec-kit`.
8. **Contract and rules**: the story contract belongs to the project, not to one repo, so with a project wiki it lives there, where the PO reads it and every repo shares it. Check the page `wiki.contractPath` with `mcp__azure-devops__wiki`, action `get_page_content`:
   - **It exists**: use it and say so. Don't copy it into the repo. If the repo also has a `contract` file, leave it (it's the fallback when the wiki can't be read) and say the wiki's is the one in force.
   - **Page not found, and the repo has a `contract` file**: offer to publish that file to the wiki. **Page not found and no file**: offer to publish the default (`${CLAUDE_PLUGIN_ROOT}/references/story-contract.md`).
   - Publishing: show the page and its path, and with an explicit "yes" call `mcp__azure-devops__wiki_upsert_page` (`wikiIdentifier` = `wiki.name`, `project`, `path`, `content`); read it back. Never overwrite a contract page that exists: changes to it are made by the team in the wiki.
   - **No wiki** (`wiki.name` empty), or they say no: if the `contract` file doesn't exist, offer to copy the default to that path.

   The rules stay in the repo: they describe this repo's code and change with it. If the `rules` file doesn't exist, offer to copy the template (`${CLAUDE_PLUGIN_ROOT}/references/engineering-rules-template.md`) to that path as a starting point. Don't fill it in: the team writes the rules (stack, architecture, tests, migrations). Until the `TODO` markers are gone, say in the summary that the rules are incomplete.
9. **Test command** (`testCommand`): the one command that runs the repo's whole test suite and exits non-zero when a test fails (e.g. `npm test`, `uv run pytest`). Propose the one in the rules file's Commands table, or the one you can see in the repo (`package.json` scripts, `Makefile`, `pyproject.toml`), and confirm it with the user. With it set, the plugin's guard blocks `gh pr create` until that command has passed on the current code. Leave it empty if the repo has no tests yet, and say in the summary that the PR isn't gated on tests.

10. **Design system** (`design`, default `DESIGN.md` at the repo root): only for a repo with a user interface; ask if you can't tell from the code. If the file doesn't exist, offer to copy the skeleton (`${CLAUDE_PLUGIN_ROOT}/references/DESIGN.md`, in the [DESIGN.md format](https://github.com/google-labs-code/design.md)). Don't fill it in: the first epic with an interface defines it in `/orbit:create-epic` (UI design stage), with the PO and the designer, and the tech lead approves it. Until its `TODO` markers are gone, say in the summary that the design system isn't defined, and that `take-task` won't invent colors, fonts or components meanwhile. Save `design` in the configuration only if the team chose another path. With no interface, skip this step and leave `design` out.

11. **Database** (`database`): `postgres` when the repo's code talks to PostgreSQL, empty otherwise. If the key is missing or empty, look in the repo's own files: a PostgreSQL driver in the dependencies (`pg`, `postgres`, `psycopg`, `asyncpg`, `pgx`, `Npgsql`, `org.postgresql`, the `pg` gem), `provider = "postgresql"` in a Prisma schema, or a `postgres` image in a compose file. Say what you found and confirm it with the user; with no sign of it, leave it empty without asking. With `postgres`, step 4 declares the Postgres skills, `create-epic` gives them to the architect and `take-task` reads them for a story that changes the schema or writes SQL. For any other database nothing changes.
12. **Security guides** (`security`, `asvsLevel`): `owasp` to give the agents OWASP's security guides, empty otherwise. If the key is missing or empty, ask once whether the team wants them, saying what they are: security requirements, guidance and a code review based on OWASP ASVS, used only for the epics and stories that touch a sensitive surface (input that comes from outside, sign-in, permissions, secrets, files, personal or financial data). Before they answer, say what turning it on brings besides the three skills this flow uses, because the plugin comes whole: `security-guidance`, which this flow uses, also starts on its own in most coding sessions of the repo and adds its text to them; `securability-engineering` starts on its own too and sets its own limits and conventions for the code; `secrets-scan` runs scanners without hiding the values they find and can leave a report with them in the working folder; and `api-security-review` includes requests meant to be sent to a running API. This flow never uses those last three, and step 4 blocks them in the repo's settings so the agent can't start them on its own in any session of the repo; a person who types a skill's command still gets it. With a "yes", ask the level too and write it in `asvsLevel`: 1 is the minimum for any application, 2 is the usual one for a system that handles personal data or money, 3 is for systems where a failure is critical. Suggest 2 when the project's context page or the repo shows personal or financial data, and 1 otherwise. With `owasp`, step 4 declares the plugin, `create-epic` adds security requirements to the PRD and `take-task` reads the guidance and reviews the branch before the pull request. Empty changes nothing else: step 4's security check and the Security line of every pull request don't depend on this key.
13. **Deep security review** (`securityReview`): `trailofbits` to give the agents Trail of Bits' differential review, empty otherwise. If the key is missing or empty, ask once whether the team wants it, saying what it is: a security review of a change that reads the git history for checks that were removed and bugs that came back, counts who calls the code that changed, looks for changed code without tests and models what an attacker could do with it. `take-task` adds it before the pull request of a high-risk story (one that changes sign-in or sessions, who is allowed to do what, money or payments, cryptography or secrets, or that removes or weakens a check), and `/orbit:security-review` uses it on a pull request, a branch or a commit range. Before they answer, say what comes with it: the skill asks for approval when it starts, and once approved the agent runs shell commands and writes files without asking while that review lasts; it writes its report as a file (this flow sends it to `.orbit/security/`, which git ignores); and its examples and its list of patterns come from smart-contract audits, so in another kind of system the method applies and many of the patterns don't. Suggest it for a repo that handles money, sign-in or personal data, and leave it empty otherwise. With `trailofbits`, step 4 declares the plugin. It doesn't depend on `security`: a repo can have either, both or neither.

14. **Language of the board** (`language`, optional): the language of what the flow writes in Boards: Task titles, the keywords of the acceptance criteria, comments and follow-up items. Look at what the project already has: the contract page, the repo's work item or PR templates and a few recent stories (`Dado / Cuando / Entonces` or `Given / When / Then`). Propose the language they use (`es` for a team that writes in Spanish) and confirm it. Without the key, Task titles are in English (`AC1: …`, `PR and review`) and the keywords are **Given**, **When**, **Then**: say so if the board's stories are in another language. If the contract page in the wiki says otherwise about the keywords, name the difference to the tech lead: the team changes the page, not this skill.

Add `.claude/orbit.local.json`, `.claude/settings.local.json`, `.orbit/` (the local copy of the wiki that `/orbit:context` brings) and `.metrics/` (the reports of `ub-mode`'s quality tools) to `.gitignore` if missing. If the dev tool is `superpowers`, add `docs/superpowers/` and `.superpowers/` too: plans and execution notes are each dev's working files, not part of the PR.

## 3. Initialize BMAD in the repo

If `_bmad/` doesn't exist at the repo root and the BMAD skills are available:

1. Check that `uv` exists (`command -v uv`). BMAD needs it; if missing, say it's installed with `brew install uv` and skip this step.
2. Invoke the `bmad-core-tools:bmad` skill with the argument `setup`. When it shows its configuration questions, propose these answers for the flow:
   - **Communication and document language:** Spanish.
   - **Output folder (`core.output_folder`):** `_bmad-output` at the repo root. These are drafts; Azure Boards is the source of truth.
   - **Artifact destinations (`artifact_destinations`):** none. Publishing to Boards is done by `create-epic`; there must not be two paths.
   - **Knowledge sources (`knowledge_sources`):** the `azure-devops` MCP, read only (`mode` = `ask`), so agents can look up existing work items. Add the ADR folder too, if the repo has one.
   - **Everything else:** BMAD's defaults.
3. BMAD requires the user to confirm its answers. Never accept them on the user's behalf: ask, and wait for a "yes". How you ask depends on the role:
   - **`po`:** one short question in plain words, with no setting names, folders or tool names. For example: "Voy a preparar la herramienta con la que se escriben el PRD y las historias, con la configuración estándar de Codimersa: todo en español, y nada se publica sin tu aprobación. ¿Sigo?". Offer the detail only as an option ("ver el detalle"), and if they ask for it, give each answer above as one line of what it means for them, not as a setting. Their "yes" to the short question is the confirmation of the answers above, and only of those: if they want something different, or BMAD asks something this list doesn't cover, show that one question as it is.
   - **`dev` or `lead`:** show the answers in one summary, as settings.
   - Whatever the role, say only what is true of this repo: don't say the product lives in a single repo unless the team said so.
4. If BMAD offers a tour at the end, skip it and continue with this flow.

If `_bmad/` already exists, don't reconfigure it; just report its status in step 5.

## 4. Declare the repo's plugins

So that everyone who opens the repo gets the same plugins, create or complete `.claude/settings.json` (if it exists, merge keys without removing anything):

```json
{
  "extraKnownMarketplaces": {
    "bmad": { "source": { "source": "github", "repo": "bmad-code-org/bmad-plugins" } },
    "codimersa": { "source": { "source": "github", "repo": "Codimersa/orbit" }, "autoUpdate": true }
  },
  "enabledPlugins": {
    "orbit@codimersa": true,
    "bmad-core-tools@bmad": true,
    "bmad-method@bmad": true,
    "superpowers@claude-plugins-official": true
  }
}
```

- Include `superpowers@...` only if `devTool` is `superpowers`.
- Always include the `codimersa` marketplace and `orbit@codimersa`, even if this machine has the marketplace as a local folder: the repo's settings are for the whole team. `Codimersa/orbit` is public, so nobody needs access to it to install.
- `"autoUpdate": true` on `codimersa` is what brings new versions of Orbit to the team: Claude Code looks for them after a session starts, and they load on the next launch. Without it, Claude Code never refreshes a marketplace that isn't Anthropic's, and each person stays on the version they installed. If the repo's `codimersa` entry already has `autoUpdate` (either value), has a `ref`, or is a local folder, leave it as it is: the team decided when to update. Don't add it to `bmad` or to `postgres-skills`.
- If `database` is `postgres`, add the Postgres skills too: best practices written by people who run PostgreSQL in production (schema design, indexes, queries, migrations, security), from Neon's public repo, under the Apache-2.0 license. It ships one skill, `postgres-best-practices`, and no hooks or servers.

  ```json
  {
    "extraKnownMarketplaces": {
      "postgres-skills": { "source": { "source": "github", "repo": "neondatabase/postgres-skills", "ref": "ee947cd12621396d9d77f3d85746ab3196113164" } }
    },
    "enabledPlugins": { "postgres-best-practices@postgres-skills": true }
  }
  ```

  The `ref` is one commit, on purpose: it's someone else's text and the agent follows it, so the team gets the version that was read, not whatever that repo has today. Write it exactly as above; a newer commit arrives with an update of this plugin. A commit as `ref` needs Claude Code 2.1.324 or later. If the repo already declares this marketplace, or has the plugin set to `false`, leave both as they are.

- If `security` is `owasp`, add OWASP's security skills too: the `code-security-skills` plugin of the Secure Agent Playbook, an OWASP project under the CC BY 4.0 license. It ships skills, reference files (ASVS and other OWASP standards) and review agents, and no hooks or servers. This flow uses three of its skills: `prd-securability-enhancement`, `security-guidance` and `code-review-security`.

  ```json
  {
    "extraKnownMarketplaces": {
      "agent-security-playbook": { "source": { "source": "github", "repo": "OWASP/secure-agent-playbook", "ref": "65d4efd2cd0b081d52101e9708792b944e4ddebb" } }
    },
    "enabledPlugins": { "code-security-skills@agent-security-playbook": true },
    "permissions": {
      "deny": [
        "Skill(code-security-skills:secrets-scan)",
        "Skill(code-security-skills:api-security-review)",
        "Skill(code-security-skills:securability-engineering)",
        "Agent(code-security-skills:api-security-reviewer)",
        "Agent(code-security-skills:code-security-reviewer)"
      ]
    }
  }
  ```

  The `deny` rules stop the agent from starting, on its own, the three skills this flow leaves alone (step 2.12 says why) and the two review agents that carry them. Write them exactly as above, with the plugin's name in front: the short name doesn't block an agent. Add the ones that are missing and keep every other rule the repo has. A rule the repo has in `permissions.allow` is the team's decision: don't add it to `deny`, and say so. Tell the tech lead what the rules don't do: a person who types a skill's command (`/code-security-skills:secrets-scan`) still gets it.

  The `ref` is one commit, for the same reason as the Postgres skills: the agent follows that text, so the team gets the version that was read. Write it exactly as above; a newer commit arrives with an update of this plugin, and it needs Claude Code 2.1.324 or later. Don't enable the playbook's other plugin, `ai-security-skills`: it tests AI agents and isn't for a product repo. The plugin can't be installed in parts: step 2.12 says what else comes with it, and the rules above block what this flow leaves alone. If the repo already declares this marketplace, or has the plugin set to `false`, leave both as they are.

- If `securityReview` is `trailofbits`, add Trail of Bits' differential review too: the `differential-review` plugin of their skills marketplace, under the CC BY-SA 4.0 license. It ships one skill, one command and one agent, and no hooks, servers or scripts.

  ```json
  {
    "extraKnownMarketplaces": {
      "trailofbits": { "source": { "source": "github", "repo": "trailofbits/skills", "ref": "149d7b21f4067765b82e67029730b42d228ef4b4" } }
    },
    "enabledPlugins": { "differential-review@trailofbits": true }
  }
  ```

  The `ref` is one commit, for the same reason as the other two: the team gets the version that was read. Write it exactly as above; it needs Claude Code 2.1.324 or later. Enable only that plugin: the marketplace has many others, some with hooks, and none of them is part of this flow. Don't add a rule for its skill to `permissions.allow`: it asks each person before it starts, and after that question it asks nothing else (step 2.13), so the question stays. If the repo already declares this marketplace, or has the plugin set to `false`, leave both as they are.

Also offer to add the flow's GitHub checks, each one only if its file doesn't exist:

- `${CLAUDE_PLUGIN_ROOT}/references/orbit-checks.yml` to `.github/workflows/orbit-checks.yml`.
- `${CLAUDE_PLUGIN_ROOT}/references/orbit-security.yml` to `.github/workflows/orbit-security.yml`. Say what it is before copying it: on every pull request it looks for secrets in the new commits (gitleaks), known vulnerabilities in the dependencies (osv-scanner) and risky code in the changed files (Semgrep's community rules). They are fixed tools, not an AI review. It starts by warning and never fails a pull request until the team sets `BLOCK` to `"true"` in the file. It runs public container images, pinned to a digest, on GitHub's runners; osv-scanner sends the names and versions of the dependencies to osv.dev and nothing else about the repo leaves it. It doesn't depend on the `security` key.

**The map's automatic update (optional).** For a repo that has code, a project wiki (`wiki.name` set) and a map in it (the page `wiki.referencePath`, default `/Referencia`, exists), also offer `${CLAUDE_PLUGIN_ROOT}/references/orbit-map.yml` as `.github/workflows/orbit-map.yml`, and add it only with the tech lead's "yes". Set its `branches:` to `baseBranch` when that isn't `main`. With no map yet, say this comes after the first `/orbit:map`, and don't add it. Before they answer, say what it is and what it costs:

- After every merge to `baseBranch` that changes code, an agent on GitHub's runner re-reads the areas the merge touched and updates the map in the wiki (`/orbit:map auto`), so the PO plans from what the system does that day. It can read the repo and write the map's pages, and nothing else.
- Nobody approves that update before it's published. The map's first page says from which commit it hasn't been reviewed, the tech lead's next `/orbit:map` is the review, and the wiki keeps every version. A change that adds or removes an area, or touches more than four, isn't published: the job leaves it for the tech lead.
- Each run spends tokens of the team's Claude key, and the code it reads goes to Anthropic's API, as in every session of this flow.
- It needs two secrets in the repo on GitHub (Settings → Secrets and variables → Actions), created there by the tech lead or an admin: `ANTHROPIC_API_KEY` (or `CLAUDE_CODE_OAUTH_TOKEN`), and `ORBIT_ADO_PAT`, an Azure DevOps personal access token with one scope, Wiki: Read & write. A team account's token is better than a person's: the wiki's history shows its owner as the author of every update. The token expires, and the job then fails and says so. Until both secrets exist the job warns and does nothing.

Never ask for a secret's value, and never write one in a file, a command or the chat.

## 4b. Code graph (optional)

The flow can use a graph of the repo's code, built with Graphify, so planning starts from the real modules and their callers. Skip this step if the repo has no code yet.

First prepare the repo, whether or not Graphify is on this machine (each dev may have it), and before any graph is built:

1. Make sure `graphify-out/` is in `.gitignore`. The graph is each dev's local copy, rebuilt from the code in seconds; committing it only produces merge conflicts.
2. Make sure `.graphifyignore` (same syntax as `.gitignore`) lists `_bmad/` and `_bmad-output/`. Without it BMAD's own scripts end up in the graph and bury the repo's code: a query about the story returns BMAD internals. This file is committed.
3. Look for third-party code copied into the repo (a vendored library, a committed dependency folder): `git ls-files | grep -oE '^(.*/)?(vendor|vendored|third_party|third-party|thirdparty|node_modules|site-packages|bower_components|Pods)/' | sort | uniq -c | sort -rn`. Show the tech lead each folder with its file count and add to `.graphifyignore` the ones they confirm. Never add one on your own: a folder with one of those names can be the team's own code. Left in, a library can be a third of the graph: its functions share names with the repo's (`request`, `get`, `send`) and its internals become the hubs.
4. Don't run `graphify claude install` or `graphify hook install`: they add a section to `CLAUDE.md` and hooks of their own. This flow calls Graphify explicitly from its skills. If the team wants them anyway, that's their decision.
5. If the `graph` key in `.claude/orbit.json` points somewhere else, keep it; the default is `graphify-out/`.

Then, on this machine:

- **Graphify isn't installed** (`command -v graphify` fails): say it's optional and how to get it (`uv tool install graphifyy`, each dev on their machine). Don't install it yourself.
- **Installed, no graph** (`<graph>/graph.json` missing): offer to build it with `graphify extract . --code-only`. It parses the code locally: no API key, nothing leaves the machine, seconds to a couple of minutes. Report the nodes and files it found.
- **Installed, graph exists**: run `graphify update .` (`graphify update . --force` when `.graphifyignore` is newer than the graph: a plain update can skip the rebuild and keep what the file now leaves out).

Read what the build or the update printed. A line such as `warning: 307 .tf file(s) contributed nothing to the graph because a dependency is missing: tree_sitter_hcl not installed. Install it with: pip install "graphifyy[terraform]"` means Graphify has no parser for that language on this machine: those files aren't in the graph, and nothing else says so. For each such line, tell the person how many files, which extra, and the command that adds it: `uv tool install "graphifyy[<extra>]"`, with every extra the repo needs in the same command, those this machine already has included (`uv tool list --show-extras`; uv keeps the list the last command named), and then `graphify update . --force`. Don't install it yourself unless the person asks: it's their machine, each dev decides, and the graph works without those files. Other warnings (files that `yielded no symbols`, a syntax error in one file) need nothing.

After building or updating it, check that the graph describes the repo: `graphify god-nodes --top 10 --json`. Each `id` starts with its file's path, with `_` in place of `/` and `.` (`libs_vendor_httpx_client_request` is in `libs/vendor/httpx/client.py`). If most of the ten are in code the team doesn't write, name the folder to the tech lead, add it to `.graphifyignore` with their "yes" and rebuild with `graphify update . --force`. Then run it once more and report the hubs.

## 5. Check requirements

Check each one and report with a table (requirement, status, how to fix). Don't install anything unless the user asks; the two exceptions, each installed with the person's "yes", are BMAD for the `po` role (section "PO or PM") and `ub-mode`'s quality tools for a dev (section "Dev", item 3). For `po` and `dev`, check only the rows their section in step 0 names, and leave the others out of the report: a row that isn't theirs is noise, not information.

| Requirement | How to check | If missing |
|---|---|---|
| Azure DevOps MCP | `core_list_projects` responds (with either prefix). The plugin ships the server; the first call opens the Microsoft sign-in in the browser. | Sign in with the **work** account. If it still doesn't respond, restart Claude Code. If `node --version` fails or is below 20, Node.js is the missing piece (the server runs on macOS, Windows and Linux with only Node). If the dev is tired of the browser sign-in on every start, or works on Linux with no display: install the Azure CLI, run `az login --allow-no-subscriptions` once with the work account and restart Claude Code; the plugin then uses that session (plain `az login` drops the session when the account has no Azure subscriptions). Never run `az login` for the dev: they sign in themselves. If the repo's `.mcp.json` also defines `azure-devops`, offer to remove that entry so there's only one copy (the plugin's). |
| BMAD (for PO and PM) | The `bmad-agent-po` and `bmad-agent-pm` skills are available **and** `_bmad/` exists (step 3). | `bmad-core-tools` and `bmad-method` plugins from the `bmad-code-org/bmad-plugins` marketplace; then step 3. |
| Superpowers (if `devTool` = `superpowers`) | The superpowers `writing-plans` and `test-driven-development` skills are available. | `/plugin install superpowers@claude-plugins-official`. |
| Spec Kit (if `devTool` = `spec-kit`) | `.specify/` exists and `speckit` commands are available (`/speckit.specify` or `/speckit-specify`). | `uv tool install specify-cli` and `specify init --here`, choosing Claude. |
| Spec Kit constitution | If using Spec Kit, `.specify/memory/constitution.md` references the rules file instead of copying it. | Propose the change; don't rewrite the constitution without permission. |
| GitHub CLI (devs) | `gh auth status` succeeds. | `brew install gh` and `gh auth login`. |
| Git identity (devs) | `git config user.email` is the work email (ask the dev if you can't tell; a personal address such as a Gmail one isn't), so commits are attributed correctly. Don't print the address in the report. Work items are assigned with the MCP's signed-in account, not this email. | `git config user.email <work email>` in this repo. |
| Orbit's updates | The `codimersa` entry under `extraKnownMarketplaces` in the repo's `.claude/settings.json` has `"autoUpdate": true`. Nothing to check when that entry is a local folder or has a `ref`. | Step 4, by the tech lead. Without it a new version arrives only by hand, in this order: `claude plugin marketplace update codimersa`, then `claude plugin update orbit@codimersa`, then restart Claude Code. The second command alone answers "already at the latest version", because it compares with this machine's copy of the marketplace. A person can also turn it on for their own machine: `/plugin`, **Marketplaces**, `codimersa`, auto-update. |
| GitHub check | `.github/workflows/orbit-checks.yml` exists. | Step 4. |
| Map update on merge (optional, tech lead) | `.github/workflows/orbit-map.yml` exists. `gh secret list --repo <repository>` shows the names of the repo's secrets, never their values: say whether `ANTHROPIC_API_KEY` (or `CLAUDE_CODE_OAUTH_TOKEN`) and `ORBIT_ADO_PAT` are there. If the command is refused, say that it couldn't be checked and go on. | Step 4. Without it the map follows the code only when the tech lead runs `/orbit:map`; without the secrets the job warns on each merge and does nothing. |
| Security check | `.github/workflows/orbit-security.yml` exists. Say whether it only warns or `BLOCK` is `"true"`. | Step 4. Without it nothing looks for secrets, vulnerable dependencies or risky code in a pull request, except the repo's own CI. |
| Security guides (if `security` = `owasp`) | The `security-guidance` skill is available (it may show a prefix, `code-security-skills:`), and the repo's `.claude/settings.json` has step 4's five `deny` rules (say which are missing, or which the team moved to `allow`). | It comes from the repo's `.claude/settings.json` (step 4): accept the plugins Claude Code offers when the repo opens, or `/plugin install code-security-skills@agent-security-playbook`, and restart. If its marketplace doesn't load, update Claude Code (a pinned commit needs 2.1.324 or later). Without it, `create-epic` and `take-task` say so and go on without the guides. |
| Deep security review (if `securityReview` = `trailofbits`) | The `differential-review` skill is available (it may show a prefix, `differential-review:`). | It comes from the repo's `.claude/settings.json` (step 4): accept the plugins Claude Code offers when the repo opens, or `/plugin install differential-review@trailofbits`, and restart. If its marketplace doesn't load, update Claude Code (a pinned commit needs 2.1.324 or later). Without it, `take-task` and `/orbit:security-review` say so and go on with the review they have. |
| Secrets scanner (devs, optional) | `command -v gitleaks` succeeds. | Install `gitleaks` with the machine's package manager (`brew install gitleaks` on macOS). Without it, `take-task` reads the branch's changes for secrets by eye before pushing, and the security check in CI is the one that scans. |
| Flow guard | Nothing to check: the plugin's hook blocks the agent from moving a story to `ready` (except on a machine with the PO role, for `/orbit:assign`) or `closed`, from moving one to `inProgress` while it is in `draft` or `closed`, from writing work items from the terminal instead of the connector, and from writing closing keywords before `AB#`; it tells the agent when the board didn't keep a state change, and shortens what the connector answers (a write comes back as a short summary, a read without the API's links and internal fields). Mention it so nobody is surprised. It sees the connector and the command line, not a script in a file: the board's own rules are the guarantee (the guide's "rules" step, including "taken only from `ready`"). | — |
| Test gate | `testCommand` in `.claude/orbit.json` isn't empty. | Step 2.9. Without it, nothing stops a PR opened with failing tests except the repo's own CI. |
| Design system (repos with an interface) | The `design` file (default `DESIGN.md`) exists, has no `TODO` and `npx @google/design.md lint <design>` exits `0`. | Step 2.10 for the skeleton; the first epic with an interface defines it. |
| Postgres skills (if `database` = `postgres`) | The `postgres-best-practices` skill is available (it may show a prefix, `postgres-skills:`). | It comes from the repo's `.claude/settings.json` (step 4): accept the plugins Claude Code offers when the repo opens, or `/plugin install postgres-best-practices@postgres-skills`, and restart. If its marketplace doesn't load, update Claude Code (a pinned commit needs 2.1.324 or later). Without it, `create-epic` and `take-task` say so and go on without the guides. |
| ub-mode | Nothing to install: the plugin ships it, and `take-task` follows it. Mention it so the team knows which principles apply. | — |
| ub-mode quality tools (devs, optional) | `~/.claude/orbit-tools/{crapper,dryer,mutator}` exist, and the repo's language is supported. | Section "Dev", item 3. Without them, `take-task` reviews complexity, duplication and test strength by hand. |
| Code graph (optional) | `command -v graphify` succeeds, `<graph>/graph.json` exists, its hubs (`graphify god-nodes --top 10 --json`) are the repo's own code, and the build left no files out for a missing extra (say which files and how many). | Step 4b. The flow works without it; with it, `take-task` and `create-epic` look up which modules, callers and tests a story touches before planning. |

End by saying what is ready and what is missing, in a few lines. For a tech lead, in a repo that already has code and a wiki with no map of it (no page at `wiki.referencePath`, default `/Referencia`): say that `/orbit:map` analyzes the code and writes the reference of what the system already does and what it doesn't, and that it's the step that lets the PO write stories for an existing system. Offer to run it now.
