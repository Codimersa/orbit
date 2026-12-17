# Changelog

Changes to the `orbit` plugin (Orbit), called `ai-flow` until 1.18.2 and `orbita` (Órbita) in 2.x. Entries before 3.0.0 use the name of their time. Format based on [Keep a Changelog](https://keepachangelog.com/); versions follow [SemVer](https://semver.org/):

- **Major**: the team must change something (config keys, board states, commands).
- **Minor**: new behavior that works with the existing config.
- **Patch**: fixes and wording.

Each release updates the version in `plugins/orbit/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` and `package.json` (all the same), adds an entry here and gets a git tag `orbit-v<version>` (`orbita-v<version>` in 2.x, `ai-flow-v<version>` up to 1.18.2).

## [3.13.0] - 2026-12-17

For the PO: what is already published can be changed from one place. `/orbit:refine` takes a story or an epic, changes the documents and the stories the change touches, and updates the wiki and the board together. No config key changes.

Tested: `npm test` (317 tests, 7 new) and `claude plugin validate .`. The new tests read the skill's text: its rules, that each document's agent and approval are the ones `create-epic` gives that stage, that the parts of `create-epic` it points to exist under those names, the order it publishes in, and that the documents and the other skills name the command.

Not run: `refine` with a model. No page and no story was changed on a wiki or a board.

### Added

- **`/orbit:refine <id> [what to change]`**, for POs and PMs. With a story's ID it refines that story; with an epic's, its documents and its stories.
  - **It finds where the change starts** (PRD, design, architecture or the stories) and follows it down: every later document and every story that names what changes is checked, and the PO sees the whole list before any agent writes.
  - **Each document is changed by the BMAD agent that wrote it** and approved as in `create-epic`, for the documents that change and only those. The agent changes only what the refinement needs. A requirement that goes away is marked as withdrawn, not deleted or renumbered.
  - **A story is changed only while nobody is building it**: in `draft`; in `ready` only on the PO's machine, with a comment that says what changed; never in progress or later, where it proposes a comment for the dev and the PO instead. It never changes a story's state. It can split a story in two, and it keeps the tags `ui`, `data` and `security` in line with the story's sections.
  - **Nothing is written until everything is approved.** Then screens, pages, stories and comments, in that order. Every page and every story is read again right before it's written, so nobody's edit is overwritten. Each changed page gets a line under "Cambios": the date, what changed and who approved it.
  - **With no change named, it reviews**: it lists what a dev would have to guess, and the PO chooses what to fix.

### Changed

- **`add-story`** sends a change to an approved document to `refine`. It sent it to `create-epic`, which is now only for what amounts to another epic.
- **`create-epic`** and **`setup`** name the command where they say what comes next.
- `README.md` has a section "Refinar una historia o una épica"; `docs/flujo.md` has the command in the diagram.
- `CONTRIBUTING.md`: every version updates the README with what's new, in the same change. A test now fails when a skill has no row in the commands table of `README.md` or of `plugins/orbit/README.md`.

## [3.12.1] - 2026-12-17

Documentation only: the README now tells what 3.8.0 to 3.12.0 added that it didn't yet. No change to the skills, the guard, the CLI or the configuration.

Tested: `npm test` (310 tests, 4 new) and `claude plugin validate .`. The new tests check the two new sections against the skills' own text (one row for each case `add-story` sorts, the tags in the skills' order), and that every link to a section of the README points to a heading it has.

### Changed

- `README.md`, new section "Agregar historias a una épica": where `add-story` sends each thing an epic left out, and what it never does (publish without the PO's "yes", rewrite the PRD, edit a released story).
- `README.md`, new section "Etiquetas en Boards": the tags each kind of work item gets, and when a story carries `ui`, `data` or `security`.
- `README.md`, "Cómo funciona": a released story's criteria are the PO's, and what Claude does when a plan would change one (3.8.0).
- `README.md`, "Sumar un repo": the `language` key and what it changes (3.8.0).
- `README.md`, "Si algo falla": three new rows, for `add-story`, for a criterion waiting for the PO and for a story `take-epic` left out.

## [3.12.0] - 2026-12-16

Two things for the PO. An epic that left something out can get more stories without being planned again, and the tags on a story now say what it touches. No config key changes. Work items that already exist keep their tags.

Tested: `npm test` (306 tests, 8 new) and `claude plugin validate .`. The new tests read the skills' text. One query was run against the real board to check its form: Boards accepts `[System.Tags] NOT CONTAINS 'bmad'` next to a `CONTAINS`, and the two answers differ.

Not run: `add-story` with a model. No story was created, changed or tagged on a board, and no PRD page was written to.

### Added

- **`/orbit:add-story <epic> [what was left out]`**, for POs and PMs. It reads the epic, its approved PRD, design and architecture in the wiki and the stories it already has, and says where each missing thing goes before writing anything: already covered by a story; one more criterion for a story still in `draft`; a new story; a bug; or a change to an approved document, which goes back to `create-epic`. The new stories are written by BMAD's PO agent with the contract, checked against it, and published under the epic in `draft` with their dependencies, after one "yes" from the PO. A requirement the PRD didn't have is added at the end of its page, under "Requisitos agregados", with who approved it; nothing else on the page changes. A story the PO already released is never edited.
- **Tags that say what a story touches.** `create-epic` and `add-story` put on each story, after `bmad; orbit`: `ui` when its Design section isn't "N/A", `data` when "Data and migrations" isn't "No schema change", and `security` when it touches a sensitive surface. They are fixed English words, read from the story's own sections; the skills never decide anything from a tag. A follow-up a dev files (`take-task`) gets the same three when it's clear what it touches.

### Changed

- **Epics and features** keep `bmad; orbit` and nothing else: the duplicate check depends on `orbit`.
- **`security-review`**, when it looks for findings already filed, leaves out the items that carry `bmad`: a planned story tagged `security` isn't a finding.
- **`create-epic`** points to `add-story` for something an existing epic left out, in its single-story path and in its closing reminders. `setup` lists the command for the PO.

## [3.11.1] - 2026-12-16

The test gate could let a pull request through on code the tests hadn't run on. It showed up as a guard test that failed about one run in five.

Tested: `npm test` (298 tests, 1 new) and `claude plugin validate .`. The new test failed three times out of three against the old guard, and passes now. The guard's own tests then passed twelve runs in a row.

### Fixed

- **The guard missed a change that kept a file's size when it was made in the same second git last saw the file.** To know which code the tests passed on, the guard hashes the working tree through a copy of git's index. git reads a file's content only when its size and times don't settle whether it changed, which it decides from the index's own time, and the copy was always newer than every file. With the size and the times unchanged, git took the file as it was, the hash stayed the same, and `gh pr create` was allowed. The copy now carries the index's time. A person rarely edits a file in the second it was committed or checked out; an agent can, and the tests did.

## [3.11.0] - 2026-12-16

`create-epic` made HTML screens for every epic with an interface, and they are the slowest part of the planning. Now the PO chooses. No config key changes, and an epic planned with screens works as before.

Tested: `npm test` (297 tests, 6 new) and `claude plugin validate .`. The new tests read the skills' text.

Not run: `create-epic` with a model, with either choice. Whether BMAD's designer writes a design in words that is enough to build from, and whether a dev's agent builds a good screen from it, is unknown until an epic is planned and built that way.

### Added

- **`create-epic`: the design's screens are optional** (step 1, "Screens"). Before the UI design stage it asks the PO once: with screens, recommended when the epic adds screens or changes how a flow works, or without them, with the design in words only. It doesn't ask when the PO already said it ("sin pantallas"), and it makes the screens when nobody chooses. Only the screens are skipped: the design stage, its approval and the design system stay.
- **Without screens**, the designer writes for each screen or flow what the person sees and in which order, the texts, the states and the design file's components it uses, and each story with an interface says in its Design section what the person sees. A design the PO already has somewhere else (a Figma link, images, a PDF) is taken as it is, and not drawn again.
- **The design page says so.** Its `## Pantallas` section starts with `Sin pantallas: esta épica se diseñó solo en texto, por decisión de <who> (<date>).`, so nobody takes the choice for files that didn't go up.

### Changed

- **`take-task`**, for a story of an epic designed without screens, builds from the story's Design section and the design file, says in the plan that there are no screens, and lists in the pull request what it decided about the layout.
- **The story contract** (the plugin's default version): when the design has no screens, the Design section says what the person sees. A contract a project keeps in its wiki isn't changed by this.

## [3.10.0] - 2026-12-16

A dev took an epic one story at a time: `/orbit:take-task`, approve a plan, wait, and again for the next one. `/orbit:take-epic` takes every story the PO released in an epic: the dev approves all the plans in one sitting and the agent builds the stories one after another, still with one pull request per story. No config key changes, and `take-task` works as before.

Tested: `npm test` (291 tests, 13 new) and `claude plugin validate .`. Four of the new tests run the git commands the skill gives, as it writes them, on a real repository with three stories stacked on one another: each worktree starts from its story's base and follows no branch; after a squash merge of the story below, the rebase leaves the stacked branch with only its own commits, and then the one above it; after a merge commit there is nothing to rewrite; the planning worktree shows the base branch's code without what the main checkout has uncommitted. Another test checks that every part of `take-task` the new skill sends the reader to exists under that name.

Not run: **the skill itself.** No session here could call a model, so no epic was taken with it: not the planning of several stories ahead of the code, not the sitting, not a run of several stories, not coming back after a merge. Nothing was tried against GitHub either: a draft pull request whose base is another story's branch, GitHub pointing it at the base branch when that branch is deleted, `gh pr ready`. Moving the session between worktrees with Claude Code's `EnterWorktree` and a `path` comes from the tool's own description, not from a run. How well a plan written before the earlier stories exist holds up is the open question, and the first real epic will answer it.

### Added

- **`/orbit:take-epic <id>`**, for an Epic or a Feature. It is a queue over `take-task`: it reads that skill and adds only what changes when the stories are taken together.
  - **The queue.** The stories and bugs in `ready` that are unassigned or the dev's, and the dev's already in progress. One in `draft`, someone else's, or one that doesn't meet the contract stays out, with every story that needs it, and the dev is told who moves each.
  - **The order.** Each story after the ones it needs (the `predecessor` links, its Dependencies section, and what the plans show). A story that needs nothing starts from the base branch; one that needs an unmerged story starts from that story's branch.
  - **The plans, together.** With Superpowers, every story is planned before any code, a later story against the earlier one's plan. The plans are saved in `.orbit/epics/AB<epic id>/` in the main checkout (not committed), each starting with the story's criteria as approved. The dev approves them in one sitting, all at once or story by story, and answers there what the run would otherwise stop to ask: reserving the stories, a worktree per story, which ignored files the tests need, follow-up items, comments for the PO, the deep security review.
  - **The run.** One story at a time. A story moves to in progress at its turn, after checking that its criteria are still the ones that were approved. Its pull request is `take-task`'s, with the story's base as its base.
  - **Stacked pull requests.** One that sits on another story's branch is opened as a draft, so it can't be merged into that branch by mistake, and names the other pull request by its number, never by its `AB#<id>`: `/orbit:sync` finds a story's pull requests by that id and holds a story back while one is open.
  - **A story that can't go on** (a plan that no longer fits, a criterion that needs the PO, a blocker) is set aside with the ones that need it, and the run goes on. An approved plan whose content has to change is never re-approved by the agent.
  - **Coming back.** The same command continues the run from its file (`run.md`) and the board: it moves merged stories on, and, with the dev's "yes", brings the next stacked pull request up to date (a rebase when the merge squashed the story below), points it at the base branch and marks it ready.
  - **With Spec Kit** the plans can't be made ahead of the code, since its commands write each spec in the story's branch: each plan is approved at its story's turn.

### Changed

- **`take-task`**, on an Epic or a Feature, also offers `/orbit:take-epic`. After a merge it moves the story only when the pull request was merged into the base branch: one merged into another story's branch isn't delivered yet.
- `setup` and `assign` name the new command where they say what comes next. The README has a section, "Tomar una épica entera", and the flow diagram shows the path.

## [3.9.0] - 2026-12-16

The map of the code followed the code only when the tech lead remembered to run `/orbit:map`, so a PO could plan an epic from a map several merges old. Now a repo can have a job that updates it after every merge. Nothing changes for a repo that doesn't add the job; there is no new config key.

Tested: `npm test` (278 tests, 31 new) and `claude plugin validate .`. The new tests run each step of the job's workflow as a script, with stand-ins for `claude`, `npm` and `npx`: what the session is called with, which tools it gets, how the Azure DevOps token reaches the connector, and what makes the job pass or fail. Seen by hand, in headless sessions of Claude Code 2.1.346 with this checkout's plugin (`--plugin-dir`): `/orbit:map` is among the session's commands; the plugin's own connector starts and connects when it is given `ORBIT_ADO_AUTH=pat` and a `PERSONAL_ACCESS_TOKEN`, and lists the wiki's tools under the names the job allows; a connector started by the session receives the session's environment; and `--setting-sources user` leaves the repo's `.claude/settings.json` out.

Not run: **the job itself, and the `auto` mode of `map` with a model.** No session here was signed in, so no model read the new step 8, and nothing was written to a wiki. The first real merge in a repo with a map and the two secrets is the test: read the job's summary and the map's first page after it. Until then, whether a model follows step 8 as written (the four areas limit, the hand-corrected lines, the exact form of the "Actualización automática" line) is unknown. Whether the token's single scope, Wiki: Read & write, is enough for the connector's calls wasn't tried either.

### Added

- **`references/orbit-map.yml`, an optional GitHub Actions job that updates the map after each merge.** On a push to the base branch that changes code, it checks out the repo with its history and the plugin, installs Claude Code at a pinned version and runs `/orbit:map auto` with nobody to ask. The session can read files, search, run eight read-only `git` commands and call the wiki's two tools; everything else is refused (`--permission-mode dontAsk`), and the repo's own `.claude/settings.json` isn't loaded. It never runs on a pull request, and one run at a time. It needs two repo secrets, `ANTHROPIC_API_KEY` (or `CLAUDE_CODE_OAUTH_TOKEN`) and `ORBIT_ADO_PAT`, an Azure DevOps token with the scope Wiki: Read & write; until both exist it warns and does nothing.
- **`/orbit:map auto`** (step 8 of the skill): updates an existing map from the commit on its first page to `HEAD`, re-reading only the areas the commits touched, and changes only what the code now adds or contradicts. It makes no first map. It publishes nothing, and leaves the change for the tech lead, when the commits add, remove or rename an area or touch more than four. A line someone corrected by hand stays; if the code contradicts it, that goes to "Por confirmar con el equipo". It ends with one of four fixed lines (`orbit-map: updated`, `current`, `left for the tech lead`, `failed`).
- **An automatic update is marked as not reviewed.** It leaves a line on the map's first page: `**Actualización automática:** de <reviewed commit> a <new commit> (<date>), sin revisar.` The tech lead's next `/orbit:map` starts from the reviewed commit, shows every capability of the areas changed since then, and takes the line off when they approve. `/orbit:map status`, `/orbit:context` (the report's `reference.reviewed`, and `INDEX.md`) and the other skills say when a plan leans on a change nobody reviewed.
- **`scripts/map-auto-report.mjs`** reads the session's output and decides the job's result. The session's exit code doesn't say what happened to the map: a session can end clean without the plugin loaded, without the connector, or without having written anything. Updated, current and left for the tech lead pass (the last one with a warning on the run's page); anything else fails, with the reason and the skill's own report in the job's summary, plus the turns and the cost.
- **`/orbit:setup lead` offers the job** for a repo that already has a map, after saying what it does, that nobody approves an update before it's published, what it costs and which secrets it needs. It never asks for a secret's value. Its report has a row for the job and whether the secrets' names are in the repo.

### Changed

- **`map`'s rule that the tech lead approves every page has one exception**, the `auto` run, and says so.
- The README has a section, "El mapa al día"; the flow diagram shows the job after the merge.

## [3.8.0] - 2026-12-16

From a dev's review of a real story taken with Orbit 3.7.0 in a repo the tech lead hadn't set up: the agent moved a story from draft to in progress with a script of its own, took an approved criterion out of the story with only the dev's "yes", and wrote to the board outside the connector because its answers were long. One new optional config key, `language`; nothing changes without it.

Tested: `npm test` (247 tests, 27 new, all in the guard) and `claude plugin validate .`. Of the 14 for the in-progress rule and the terminal writes, 9 were seen failing first and 5 passed from the start: they pin what must stay allowed. The 4 for the shortened write were written together with the code. Of the 7 for the filtered read, 5 were seen failing first, and so were the 2 for indented JSON. On one made-up item in the REST API's shape (6,507 characters, 1,983 of them its description and criteria), the hook's answer to a read was 3,079 characters and to a write 180. `live/guard-live-check.mjs` was run against a stand-in for `claude`, for both of its verdicts.

Not run: any skill, on any story. **The shortened responses weren't seen in a live session**: that Claude Code gives the model the hook's answer in place of the connector's (`updatedMCPToolOutput`, as its hooks reference describes) is what `npm run check:live` checks, and it couldn't run where this was written (no signed-in `claude` in that shell). Neither was the shape of a real `tool_response` seen, nor a real item's size. If Claude Code ignores the hook's answer, the agent gets the full one, as before.

### Added

- **The guard blocks a story from entering `inProgress` before the PO approved it.** It remembers the state the board showed for each work item it read or wrote, and blocks the move when that state is `draft` or `closed`, for every role; a story whose state it hasn't seen must be read first, and a story can't be created in progress. Tasks aren't affected. Until now only `ready` and `closed` were guarded, so `draft` → `inProgress` went through, the connector included.
- **The guard blocks work item writes from the terminal**: `PATCH`, `POST` or `DELETE` to `_apis/wit/workitems` or `_apis/wit/$batch` (curl, `az rest`, inline Python or Node), `az boards work-item update|create|delete|relation add|remove` and `az devops invoke --area wit` with a writing method. Reads are allowed. It sees the command line only: a script in a file is out of its sight, and the board's own rule is the guarantee. The Boards guide adds that rule ("Taken only from Ready").
- **The guard shortens the connector's answer to a work item write** to each item's id, revision, type, state, assignee and parent, when the answer is over 2,000 characters and shows no failure. `ORBIT_GUARD_FULL_RESPONSES=1` keeps it whole.
- **The guard filters what a work item read returns** (`get`, `get_batch`, comments): out go the API's `_links` and `url`s, the internal fields (area and iteration ids and levels, watermark, kanban `WEF_` columns) and the indentation; a person becomes `Name <account>` and a link to a work item its `id`. Every other field stays, a team's custom ones included. Only when the response is JSON, over 1,000 characters, and at least a fifth shorter afterwards. The same variable keeps it whole.
- **`npm run check:live`** (`live/guard-live-check.mjs`, in the plugin's repo, not shipped with the plugin): a headless Claude Code session with this checkout's plugin and a stand-in connector, which says whether the model received the short answers. It touches no board.
- **`take-task`: a change to the approved criteria goes to the PO** (step 4, "if the plan changes the criteria"). Taking a criterion out, moving it or rewording it needs a comment for the PO with what changes, where it goes and why, and their answer; the pull request has a "Scope changes" section. The skill never edits the criteria field.
- **`take-task`: Boards is written only through the connector**, as a fixed rule, with the reason.
- **`language` in `.claude/orbit.json`** (optional, e.g. `es`): Task titles (`CA1: …`, `PR y revisión`), the criteria's keywords (**Dado**, **Cuando**, **Entonces**, **Y**), comments and follow-up items are written in that language. `setup lead` proposes it from what the board already has (step 2.14). Without the key nothing changes: titles and keywords in English.

### Fixed

- **The guard lost the items of a response whose JSON is indented.** A line break between `"id"` and `"rev"` inside a text block hid every item from it: it then knew only one item of a batch read, by the fallback, and asked to read the others again before a state change. Line breaks and tabs are now read as spaces.

### Changed

- **Story contract (default version):** a criterion says what a person or another system can observe; how it's verified in the code goes in "Notes for the dev". A project whose contract is a wiki page keeps its own text.
- **`take-task`** names the pull request's Task by what it is, not by its English title, so a board in another language can be resumed.

## [3.7.0] - 2026-12-14

The skills' own text, after reading all eleven line by line: statements that their files or the plugin's code contradicted, and a step that delegated whatever the story's size. No change to the configuration.

Tested: `npm test` (220 tests, 8 new; 7 seen failing first, and one that passed from the start: it pins the shape of the status report, which the `context` skill now describes) and `claude plugin validate .`.

Not run: `take-task` on a real story with the new choice between subagents and inline; `/orbit:context status`. No skill was run to measure what these changes do to quality or cost.

### Changed

- **`take-task` no longer runs the plan with subagents by default.** With Superpowers it uses `subagent-driven-development` when the plan has several tasks with clean boundaries, each big enough to repay what a subagent reads before it starts, and `executing-plans` (inline) for a small story, for tasks that build on each other's code, or when the dev prefers it. It says in one line which one and why.

### Fixed

- **`take-task`** said the guard "enforces the two rules above" when the two rules above that line had become the Postgres and Security ones; it now names the state and `AB#` rules. Two bullets told how to hand the Task batches to a subagent, with different fields to read back and different figures: there is one now, and the read-back asks for the state, the assignee and the type.
- **`context`** described one report for every run, but with `status` the program returns only `missing` and each page's path and state. The skill now says so, and that a `reference` that isn't there doesn't mean there is no map: the map, the contract and the ideas' states come from the local copy's `INDEX.md`, or aren't known until the pages are brought.
- **`setup`** pointed to `docs/azure-boards-github-setup.md`, a path that exists in the plugin's repo and not in the team's; it now gives the guide's URL. It also called BMAD for the PO the one thing it installs with a "yes", when it installs `ub-mode`'s quality tools for a dev the same way.
- **`check-docs`** announced two closing sections of its report and listed three.

## [3.6.0] - 2026-12-11

Worktrees and the code graph. `take-task` settles where a story is built before it creates the branch, and `setup` says when Graphify can't read some of the repo's files. No change to the configuration.

Tested: `npm test` (212 tests, 14 new; 13 seen failing first, and one that passed from the start, the guard in a worktree that carries the config: it pins behavior the new step depends on) and `claude plugin validate .`. The new step 3, given to a fresh agent on sample repos with a remote, one run per case and with git as the only worktree tool: in the main checkout it asked the question and stopped, with no branch and no worktree created; in a session already inside a worktree it didn't ask and created the story's branch there; with a "yes" it checked the config on the base branch, created the worktree in a folder git ignores, copied the dev's own Orbit file and ran the tests; with a "yes" in a repo whose config isn't committed it created nothing, said why and went on in the checkout. With Graphify 0.9.108: on a sample repo the warning about unread files came with `extract`, with a plain `update` and with `update --force`, on standard error and with exit code 0; on a real repo, 438 Terraform files were out of the graph until the extra was installed, and with it the graph went from 11,410 nodes to 14,109. Run in the main checkout, Graphify left a worktree under `.claude/worktrees/` out of the graph.

Not run: `take-task` end to end with the new step; the step with Claude Code's own worktree tool; installing a second Graphify extra after a first one; other Graphify versions.

### Added

- **`take-task` asks for a worktree for each story**, every time and before the branch exists (step 3, "Workspace"), because a dev forgets to open the session in one. It doesn't ask when the session is already in a worktree, and it goes back to the one the story has when resuming. With a "yes" it creates the worktree with the harness's own tool (in Claude Code, `EnterWorktree`) or with `git worktree add`, copies the dev's `.claude/orbit.local.json`, installs the dependencies and runs the tests once. With a "no" it goes on in the checkout after showing what is uncommitted there. It creates none when `.claude/orbit.json` isn't on the base branch: the worktree would have no config. After the merge it offers to remove the worktree.

### Changed

- **`setup`, step 4b**, reads what Graphify printed when it built or updated the graph. A warning that files "contributed nothing to the graph because a dependency is missing" means a language needs an extra (Terraform, SQL): `setup` says how many files, which extra and the command that adds it, and doesn't install it on its own. The report's code graph row says it too.
- **`take-task` creates the story's branch with `--no-track`**, so it doesn't follow the base branch. With Superpowers, the worktree is no longer an option left to `using-git-worktrees`: step 3 settles it for both dev tools.
- The READMEs: the worktree question in `take-task`, and the Graphify extras.

### Fixed

- **The guard judged a worktree by the main checkout's files** when the worktree's branch didn't carry `.claude/orbit.json`: it found the config in the main checkout, and a test pass there, or a pass before the worktree's code changed, let `gh pr create` through. The pass now speaks for the working tree the command runs in, inside or outside the repo's folder. Nothing changes for a checkout that carries its own config.

## [3.5.0] - 2026-12-10

The code graph: two fixes that came out of comparing Graphify with another tool on a real repo that carries a vendored library. No change to the guard, the CLI or the configuration.

Tested: `npm test` (198 tests, 7 new, each seen failing first) and `claude plugin validate .`. With Graphify 0.9.108, on a sample repo and on a copy of the real one: `graphify affected "request"` answered for a class `Request` with "No affected nodes found" and exit code 0, while `"<path>::request"` answered for the function, with its callers. Following setup's new steps on the copy, the search found the vendored folder (350 files); with it in `.graphifyignore` the graph went from 18,811 nodes to 11,358 and its ten most connected nodes from all ten in the library to all ten in the repo's own code. After `.graphifyignore` changed, a plain `graphify update .` rebuilt the graph in one repo and skipped the rebuild in the other; `--force` rebuilt it in both.

Not shown: that the old wording led an agent to a wrong conclusion. Given the old and the new text of `take-task`'s graph step and asked to list a function's callers (one run per wording on each repo), the agent reached the same correct list with both; with the old text it got the wrong node first, noticed it and searched the code, and with the new one it asked for the right node in one call. Not run: `take-task`, `create-epic`, `map` or `setup` end to end with these changes, and other versions of Graphify.

### Fixed
- `take-task` asks the graph about a function by its file and name (`graphify affected "<path>::<name>"`), never by a bare name, which can resolve to another node and return an empty answer without an error. It reads which node answered, and it doesn't take "No affected nodes found" as proof that nothing calls the code: it searches the code first. Before the pull request it takes the functions it changed from the diff.
- `take-task`, `create-epic`, `map` and `setup` rebuild the graph with `graphify update . --force` when `.graphifyignore` is newer than the graph, so a folder the team has just left out doesn't stay in each dev's local graph.

### Changed
- `setup`, step 4b: looks for third-party code copied into the repo (`vendor/`, a committed dependency folder) and adds to `.graphifyignore` the folders the tech lead confirms, never on its own. After building the graph it checks that its most connected nodes are the repo's own code (`graphify god-nodes --top 10 --json`), and the report's row says so. The step now prepares the repo before it builds anything.
- `create-epic` and `map` ask for the hubs with `--json`, which shows where each one lives, and don't pass hubs in third-party code on as the repo's modules.
- Plugin README: the `graph` entry says third-party code stays out of the graph.

## [3.4.1] - 2026-12-10

Documentation only: the security steps of 3.4.0 now appear in the two places a reader looks first. No change to the skills, the guard, the CLI or the configuration.

Tested: `npm test` (191 tests, 4 new) and `claude plugin validate .`. The new tests check that the diagram keeps the security step between the code and the pull request, that every arrow joins boxes the diagram declares, and that the links point to a section that exists; the first two were also checked by breaking the diagram on purpose. Not checked: how the diagram draws on GitHub. It could not be drawn on this machine, so it has only been read as text.

### Changed
- `docs/flujo.md`: the flow diagram has a security step before the branch is pushed, a pull request that carries the Security line, and `/orbit:security-review` as a path of its own whose findings reach the PO as drafts. A new section, "Dónde entra la seguridad", says what each step does and points to the README for how to turn each part on.
- README, "Sumar un repo": says that security is decided in that step: the check comes with `adopt` and `/orbit:setup lead`, the OWASP guides and the deep review are optional and asked for (`--security owasp`, `--security-review trailofbits`), and a repo that was already added runs `/orbit:setup lead` again.

## [3.4.0] - 2026-12-10

Security in the flow, in three parts. The first works in any repo: a check on every pull request and a secrets scan before the branch is pushed. The second is optional and per repo, like the Postgres guides: OWASP's security skills for the epics and stories that touch a sensitive surface. The third is a deeper review: Trail of Bits' differential review for high-risk stories, also optional and per repo, and a new command, `/orbit:security-review`, for code that already exists. Works with the existing configuration: a repo that is already set up gets the check and the new keys when the tech lead runs `/orbit:setup lead` (or `codimersa-ia adopt`) again.

Tested: `npm test` (187 tests, 26 new) and `claude plugin validate .`. The check's three scans and its verdict ran on this machine the way a runner runs them (the workflow's own scripts through `bash -e`, with the pinned images in Docker) against sample repos: a pull request with a planted fake token, a dependency with known vulnerabilities and an injectable command (three findings, the token redacted in the log); a clean pull request in a repo with no dependencies ("nothing found" and "nothing to scan"); commits missing from the checkout (reported as not run, never as clean); a pull request that only deletes files; a file name with spaces. `take-task`'s secrets command ran as written on a sample branch and found a token committed two commits back. In a separate, empty install of Claude Code 2.1.340 the OWASP plugin installs as `code-security-skills@agent-security-playbook` at the pinned commit (11 skills, 5 agents, no hooks, no servers) and `claude plugin marketplace update` keeps the pin. That plugin's instruction files at the pinned commit (11 skills, 10 plays, 5 agents, 2 templates and 5 prompt files, about 6,000 lines) were read in full by a reviewing agent, and its four data folders sampled and searched; the agent's report arrived cut short, so the three skills this flow uses and the parts it warns about were read again directly. `codimersa-ia adopt`, with and without `--security owasp`, on sample repos. The block rules were tried in headless sessions of Claude Code 2.1.341 with the plugin loaded from its folder: with the settings file that `adopt --security owasp` writes, the agent's calls to the three skills and to a blocked review agent are refused and `security-guidance` still loads; a rule also holds inside a subagent and when the skill is called with arguments, leaves a skill with a similar name alone, and needs the plugin's name in front to block an agent. Trail of Bits' plugin was read whole at the pinned commit (its skill and the four files it loads, its command, its agent and its README; about 1,600 lines) and searched for network calls, risky commands and hidden text: none. In a separate, empty install it installs as `differential-review@trailofbits` at that commit (2 skills, 1 agent, no hooks, no servers) and `claude plugin marketplace update` keeps the pin. In headless sessions: its skill is refused until its own start is approved, and once approved a shell command that needed approval ran without asking. `codimersa-ia adopt` with both flags on a sample repo. `/orbit:security-review` ran for real, in headless sessions, on a sample repo whose branch removes an ownership check, deletes its test and adds a query built from request input: without an approval it stopped and asked before the deep review; with the approval it ran `differential-review`, reported the three problems and that the removed check was an earlier fix, read the base version with `git show` and `git blame` (no checkout: the reflog didn't change) and wrote its report only under `.orbit/security/`.

Not run: the check as a real workflow on GitHub's runners (it has only run locally, on macOS with Docker); `create-epic` and `take-task` using the OWASP skills in a real epic or story; `/orbit:setup` with these changes on a real repo; the secrets scan with a `gitleaks` installed on the machine (it ran from the container image); Windows and Linux. Not checked: whether the license of Semgrep's community rules fits every team's use of them. Also not run: `/orbit:security-review` filing its findings in Boards (that session had no connection to it), on a pull request or a folder, with OWASP's review or with none; and the deep review inside `take-task`, in a real story. Not tried: the block rules in an interactive session, and whether a blocked skill still loads into an agent that lists it (those agents are blocked instead). Known limit: the rules don't stop a person who types a blocked skill's command. One run of the suite during this work failed one test; the fourteen runs after it passed and the test wasn't identified.

### Added
- **Security check for pull requests**: `references/orbit-security.yml`, copied to `.github/workflows/` by `codimersa-ia adopt` and `new` and offered by `/orbit:setup lead`; a file that already exists is left alone. Three fixed tools, not an AI review: gitleaks on the pull request's commits, osv-scanner on the dependencies, Semgrep's community rules on the files the pull request adds or changes. Each runs from a container image pinned to a digest with the repo mounted read-only, the action is pinned to a commit, and the job has read access only. It starts by warning (annotations and a summary, the check stays green); with `BLOCK` set to `"true"` in the file a finding fails it, and so does a scanner that didn't run.
- **Secrets before the push, and a Security line in every pull request.** `take-task` looks for secrets in every commit of the branch before pushing (with `gitleaks` when installed, by reading the diff otherwise) and stops on a finding. The pull request's description says what was checked and what wasn't.
- **OWASP security guides, optional per repo.** New keys in `.claude/orbit.json`: `security` (`owasp` or empty) and `asvsLevel` (1, 2 or 3; default 2). With `owasp`, the repo's `.claude/settings.json` declares the `code-security-skills` plugin of [OWASP's Secure Agent Playbook](https://github.com/OWASP/secure-agent-playbook) (CC BY 4.0), pinned to one commit (`65d4efd`). `create-epic` runs `prd-securability-enhancement` on the PRD draft and keeps only the missing security requirements, which become acceptance criteria. `take-task` reads `security-guidance` while planning and runs `code-review-security` on the branch's changes before the pull request: a critical or high finding in the story's own code is fixed with a failing test first, the rest becomes a follow-up work item. Only for work that touches a sensitive surface; the repo's engineering rules win; the guides' request to cite requirements in code comments is not followed (they go in the pull request); nothing is ever run against a live system; a missing skill never blocks an epic or a story. The plugin can't be installed in parts, and three of its skills aren't for this flow: `secrets-scan` (its scanners don't hide what they find, and one writes a report file with the values), `api-security-review` (it includes requests to send to a running API) and `securability-engineering` (its own limits and conventions for the code). Two of the plugin's skills also start on their own in most coding sessions of the repo. `/orbit:setup` says all this before the team turns the guides on, `take-task` tells the agent not to use those three, and the repo's `.claude/settings.json` gets `permissions.deny` rules for them and for the two review agents that carry them (`api-security-reviewer` and `code-security-reviewer`), so the agent can't start them on its own. The repo's other rules are kept, and a rule the team moves to `allow` stays there. The playbook's other plugin, `ai-security-skills`, is not declared.
- `/orbit:setup`: step 2 asks about the security guides and the ASVS level, step 4 declares the plugin and offers the check, and the report has three new rows (security check, security guides, secrets scanner).
- `codimersa-ia adopt` and `new`: `--security owasp`. The key is a team's decision and is never detected; a repo whose config already says `owasp` keeps its plugin when the command runs again.
- Engineering rules template: a line for the team to say whether the security check warns or blocks, and who looks at its findings.
- **Deep security review, optional per repo.** New key in `.claude/orbit.json`: `securityReview` (`trailofbits` or empty). With `trailofbits`, the repo's `.claude/settings.json` declares the `differential-review` plugin of [Trail of Bits' skills](https://github.com/trailofbits/skills) (CC BY-SA 4.0), pinned to one commit (`149d7b2`), and only that plugin of the marketplace. `take-task` runs it before the pull request of a high-risk story: one that changes sign-in or sessions, who is allowed to do what, money or payments, cryptography or secrets, or that removes or weakens a check. The review reads the git history of the lines that changed, counts who calls them, looks for changed code without tests and models an attacker. Orbit's rules around it: the agent never checks out another commit for it, its report goes to `.orbit/security/` (ignored by git) and nowhere else, a proof of concept is written and never run, and a finding is fixed with a failing test first or becomes a follow-up work item. It doesn't depend on `security`. What a team should know before turning it on, and `/orbit:setup` says: the skill asks for approval when it starts and then runs shell commands and writes files without asking (Orbit adds no rule that approves it for the team), and its examples and pattern list come from smart-contract audits.
- **`/orbit:security-review <pr | branch | base..head | folder>`**: a new command for devs and tech leads, to review code that already exists. It uses the reviews the repo has (the differential review for a change, OWASP's `code-review-security` for a change or a folder, both for a high-risk change) and reviews on its own when there is none. It reads only: no changes, no commits, no checkout of another branch, nothing against a running system. A critical or high finding is reported only when the path to it was followed in the code; otherwise it is "to confirm". The report is a local file under `.orbit/security/`; with the user's approval, each root cause is filed in Boards in draft, tagged `orbit; security`, for the PO to prioritize.
- `/orbit:setup`: step 2 asks about the deep review, step 4 declares its plugin, and the report has a row for it.
- `codimersa-ia adopt` and `new`: `--security-review trailofbits`, with the same rules as `--security`: never detected, and kept when the command runs again.

## [3.3.0] - 2026-12-09

New versions of Orbit reach the team on their own. Until now a machine stayed on the version it installed: Claude Code doesn't refresh a marketplace that isn't Anthropic's unless auto-update is on, and `claude plugin update orbit@codimersa` alone answered "already at the latest version". Works with the existing configuration: a repo that is already set up gets the change when the tech lead runs `/orbit:setup lead` (or `codimersa-ia adopt`) again and merges it.

Tested: `npm test` (161 tests, 5 new) and `claude plugin validate .`. In a separate, empty install of Claude Code 2.1.340 with Orbit 3.1.0: `claude plugin update orbit@codimersa` alone says "already at the latest version (3.1.0)"; after `claude plugin marketplace update codimersa` the same command updates it to 3.2.0. The `autoUpdate` key on an `extraKnownMarketplaces` entry is in Claude Code's documentation and in the public settings schema, and Claude Code 2.1.340 reads a settings file that has it without complaining.

Not run: the automatic update itself. It runs inside an interactive session (after the first message, with a delay of up to ten minutes), so it wasn't seen bringing a new version to a machine; the next release is the first real check. Also not run: the same from Claude Desktop, whether the repo's key wins when a person's own settings declare the marketplace without it, `/orbit:setup` with these changes on a real repo, and Windows and Linux.

### Added
- **Auto-update for Orbit's marketplace.** `codimersa-ia adopt` and `new`, and step 4 of `/orbit:setup lead`, write `"autoUpdate": true` on the `codimersa` entry of the repo's `.claude/settings.json`, also in a repo set up before. They leave the entry alone when the repo already set `autoUpdate` (either value), pinned a `ref` or reads a local folder. BMAD's marketplace and the Postgres skills (pinned to a commit) are not touched.
- `/orbit:setup`: a new check, "Orbit's updates", for every role. For a PO it also offers to bring the latest version now and runs the two commands with their "yes".

### Changed
- README, "Actualizar": the two commands in order (the marketplace, then the plugin) and why the second one alone isn't enough; how a team turns auto-update off or pins a version. The install prompt updates a plugin that was already installed. New row in "Si algo falla".

## [3.2.0] - 2026-12-09

Postgres guides for the repos that use PostgreSQL, from Neon's public `postgres-skills` repo. Optional and per repo: it works with the existing configuration, and a repo without PostgreSQL sees no change. A repo that already has `.claude/orbit.json` gets the new `database` key from `/orbit:setup lead`.

Tested: `npm test` (156 tests, 19 new) and `claude plugin validate .`. In a separate, empty install of Claude Code 2.1.340: the plugin installs as `postgres-best-practices@postgres-skills`; with its marketplace pinned to a commit it installs at that commit and `claude plugin marketplace update` doesn't move it. In a test repo with `pg`, `codimersa-ia adopt` wrote the settings in the same shape Claude Code writes for a pinned marketplace, and a second run changed nothing. The pinned commit's skill was searched for hidden instructions, download commands and links (only postgresql.org); its 13 references weren't read in full. Not run: opening a repo with these settings in Claude Code and accepting the plugin; `create-epic` and `take-task` using the skill in a real story; `/orbit:setup` on a real repo with PostgreSQL; Windows and Linux.

### Added
- **Postgres guides for repos that use PostgreSQL.** New optional key `database` in `.claude/orbit.json` (`postgres` or empty). With `postgres`, the repo's `.claude/settings.json` declares the `postgres-best-practices` plugin of `neondatabase/postgres-skills` (Apache-2.0; one skill, no hooks or servers): best practices for schema design, indexes, queries, migrations and security, written by people who run PostgreSQL. `create-epic` gives them to the architect before the architecture stage, and `take-task` reads them for a story that changes the schema or writes SQL. The repo's engineering rules win over them, and a story isn't blocked when the skill is missing. A repo without PostgreSQL sees no change.
- The plugin is pinned to one commit (`ee947cd`), not to a branch: its text is followed as instructions, so a change in that repo reaches the team only with an update of Orbit. Pinning to a commit needs Claude Code 2.1.324 or later.
- `codimersa-ia adopt` and `new`: detect PostgreSQL from more of the repo's own files (the `postgres`, `pg-promise`, Neon and Vercel drivers for Node; a Prisma schema; `pgx` and `lib/pq` in Go; `Npgsql` in .NET; `org.postgresql` in Maven and Gradle; the `pg` gem; a `postgres` crate or feature in Rust; a `postgres` image in a compose file), show the database they found, write `database` and declare the plugin. What a repo already decided (another commit, or the plugin turned off) stays.
- `/orbit:setup`: step 2 asks about the database, step 4 declares the plugin, and the checks for `lead` and `dev` say whether the skill is available.

## [3.1.0] - 2026-12-08

The design's screens are no longer lost: `create-epic` keeps them in the project wiki and `take-task` reads them. It works with the existing configuration. Sending and bringing screens needs the person's Azure CLI session (`az login --allow-no-subscriptions`); without it the text pages are published as before and the skill says where the screens stayed.

Tested: `npm test` (137 tests, 23 new) and `claude plugin validate .`. Against the pilot project's real wiki, with Chrome on macOS: a screen and its capture went up, came back identical, and weren't sent again on a second run; once the epic's `Diseno UX` page linked them, `wiki-pull.mjs` brought both to `.orbit/wiki/.attachments/`, the HTML identical to the original. The commands of the README prompt were run in a separate, empty install. Not run: `create-epic` and `take-task` end to end with screens; Windows and Linux; the capture with Edge or Chromium; the README prompt pasted in a new Code chat; how the wiki page shows the capture in a browser.

Known, from before this version: `wiki-pull.mjs` writes the date of the copy in UTC, so late in the day it can show the next day's date.

### Added
- **Design screens are kept.** Until now the HTML screens BMAD's UX designer writes stayed in `_bmad-output/`, which git ignores, on the machine of whoever ran `create-epic`. Now `create-epic` uploads the screens the PO approved to the project wiki, as attachments of the epic's `Diseno UX` page, under a `## Pantallas` section with a capture of each one and a link to its HTML.
- New program `scripts/wiki-attach.mjs`: sends the files byte for byte with the Azure CLI session (HTML, images and PDF, up to the wiki's 19 MB per file), makes the capture with Chrome, Edge or Chromium when there is one, never sends the same content twice and never replaces an earlier version. It refuses files outside the repo and warns when an HTML needs files that don't go up with it.
- `scripts/wiki-pull.mjs` (`/orbit:context`) also brings the attached files the pages link to `.orbit/wiki/.attachments/`, and `INDEX.md` lists them.
- `take-task`: for a story with screens, brings them and reads them as the reference for layout, texts and states. A screen is a mockup, not code to ship, and the design file wins on values.
- Story contract: the Design section names the screen files the story implements.
- README: a prompt to paste in a Code chat that installs the plugin (Node check, marketplace, plugin, version) and stops before `/orbit:setup`. The steps by hand stay, for when the `claude` command isn't there.

### Changed
- README and `setup`: the marketplace repo `Codimersa/orbit` is public, so installing needs no GitHub access. `gh auth login` is asked only of those who open pull requests, and "Repository not found" in troubleshooting now refers to the project's repo.

## [3.0.3] - 2026-12-08

Documentation only: a shorter README. No change to the skills, the guard, the CLI or the configuration.

Tested: `npm test` (114 tests, none new) and `claude plugin validate .`; every link in the README points to a file that exists. Not checked: how the README renders on GitHub.

### Changed
- README: shorter (305 → 114 lines) and by task: how the flow works, install, commands, adding a repo, the wiki, updating and troubleshooting. No behavior change.
- The detail it had moved to its own files: the full flow diagram to `docs/flujo.md`, the steps for repos set up under an earlier name to `docs/migrar-a-orbit.md`, and the maintainer notes to `CONTRIBUTING.md`.
- Plugin README: the note about the earlier names is now one pointer to `docs/migrar-a-orbit.md`.

### Fixed
- This file: the header named the plugin folder `plugins/orbita`, and the 3.0.0 entry showed the prefix change as `/orbit:…` → `/orbit:…` instead of `/orbita:…` → `/orbit:…`.

## [3.0.2] - 2026-12-08

The marketplace repo was renamed again on GitHub, from `Codimersa/orbita` to `Codimersa/orbit`. Same changes as in 3.0.1, with the final name: setup, the CLI and the READMEs use `Codimersa/orbit`, and setup and the CLI move a repo's settings from either earlier name. The marketplace is still called `codimersa`.

Tested: `npm test` (114 tests, 1 new) and `claude plugin validate .`.

## [3.0.1] - 2026-12-08

The marketplace repo was renamed on GitHub from `Codimersa/ia-plugins` to `Codimersa/orbita` (3.0.0 still named the old one). The marketplace keeps its name, `codimersa`, so `orbit@codimersa` doesn't change and marketplaces already added keep working through GitHub's redirect.

Tested: `npm test` (113 tests, 1 new) and `claude plugin validate .`.

### Changed
- `/orbit:setup lead` writes `Codimersa/orbita` as the marketplace repo in `.claude/settings.json`, and its renaming step also updates a repo that still points to `Codimersa/ia-plugins`.
- The `codimersa-ia` CLI does the same, and drops `orbita@codimersa` and `ai-flow@codimersa` from `enabledPlugins` when it adds `orbit@codimersa`. Run it with `npx github:Codimersa/orbita`.
- README and plugin README: the repo's new name in the installation steps.

## [3.0.0] - 2026-12-08

The plugin is now called **Orbit** (`orbit`), and gains `ub-mode` and a design system with `DESIGN.md`. Major version because the team must act: every command changes its prefix again (`/orbita:…` → `/orbit:…`) and each person installs the plugin under its new name. The marketplace repo keeps its name (`Codimersa/ia-plugins`).

Tested: `npm test` (112 tests: 4 for the skeleton and the vendored skill, 5 for the `orbita` names) and `claude plugin validate .`. The skeleton was run through Google's lint (`npx @google/design.md lint`): it fails with 18 errors while values are `TODO`, and a copy with the values filled in passes. Not run for real yet: installing `orbit` on a machine that had `orbita`, the renaming step of `/orbit:setup`, `take-task` with `ub-mode` on a story, the quality tools on a repo, and `create-epic` defining a design system with a PO.

### Changed
- **Name:** `orbita` (Órbita) → `orbit` (Orbit). Commands `/orbit:<command>`; install with `/plugin install orbit@codimersa`.
- **Files:** `.claude/orbita.json` → `.claude/orbit.json`, `.claude/orbita.local.json` → `.claude/orbit.local.json`, `~/.claude/orbita.user.json` → `~/.claude/orbit.user.json`, the local wiki copy `.orbita/` → `.orbit/`, the GitHub check `orbita-checks` → `orbit-checks`.
- **Environment variables:** `ORBITA_ADO_AUTH`, `ORBITA_ADO_TENANT` → `ORBIT_ADO_AUTH`, `ORBIT_ADO_TENANT`.
- **Boards tag** on new items: `orbit`. Plugin folder `plugins/orbita` → `plugins/orbit`; release tags `orbit-v<version>`.
- Nothing breaks meanwhile: the guard, the wiki copy, the Azure DevOps launcher, the CLI and every skill read the `orbita` names (and still the `ai-flow` ones) when the new files aren't there; the newest name wins. `create-epic` looks for epics tagged `orbit`, `orbita` or `ai-flow`. `/orbit:setup` renames the old files from either name.

### Added
- **`/orbit:ub-mode`**: Uncle Bob's engineering principles ([unclebob/ub-mode](https://github.com/unclebob/ub-mode), MIT), vendored at commit `3da62bf` with its license. An "In Orbit" section adapts it to the flow: push the branch and open a PR instead of pushing to the main line, `AB#<id>` commits, the log goes in the PR description, cleanup only of what the session created, and work outside the story becomes a follow-up. The repo's engineering rules win over it; it wins over the dev tool's habits.
- **`take-task` follows `ub-mode`** in every story, with Superpowers and with Spec Kit (subagents are told to load it too). Before the PR it runs `crapper`, `dryer` and `mutator` when installed and the language is supported, or reviews complexity, duplication and test strength by hand; the PR description gains "Quality" and "Log".
- **`/orbit:setup dev`** offers to install those three tools in `~/.claude/orbit-tools/` (one "yes", only on the dev's machine), and says when the repo's language isn't supported.
- **Design system with `DESIGN.md`** ([format by Google Labs](https://github.com/google-labs-code/design.md)): `references/DESIGN.md` is a skeleton with the format's ten sections, every value `TODO` and a guiding question per section. `/orbit:setup lead` offers it for repos with an interface.
- **`create-epic`**: before the UI design stage, the designer agent works only with the design file's tokens and components; if the file is missing or has `TODO`, the first epic with an interface defines it with the PO, and adopting it becomes part of the epic's first story (this skill never commits).
- **`take-task`** reads the design file for stories with an interface, uses only its values, lints it when the story changes it, and asks before going on when the design system isn't defined.

### Changed (besides the name)
- Story contract: the Design section also names the design file's components the story uses, and says when it adds or changes one.
- `.metrics/` (the quality tools' reports) is added to `.gitignore` by `/orbit:setup lead` and by the `codimersa-ia` CLI.

## [2.0.0] - 2026-12-07

The plugin is now called **Órbita** (`orbita`): "organiza personas, agentes y herramientas alrededor de cada historia". Major version because the team must act: every command changes its prefix and each person installs the plugin under its new name.

Tested: `npm test` (103 tests), including the new ones for the old file names. Not run for real: installing `orbita` on a machine that had `ai-flow`, and the renaming step of `/orbita:setup` on a repo.

### Changed
- **Commands:** `/ai-flow:<command>` → `/orbita:<command>`. Install with `/plugin install orbita@codimersa`.
- **Files:** `.claude/ai-flow.json` → `.claude/orbita.json`, `.claude/ai-flow.local.json` → `.claude/orbita.local.json`, `~/.claude/ai-flow.user.json` → `~/.claude/orbita.user.json`, the local wiki copy `.ai-flow/` → `.orbita/`, the GitHub check `ai-flow-checks` → `orbita-checks`.
- **Environment variables:** `AI_FLOW_ADO_AUTH`, `AI_FLOW_ADO_TENANT` → `ORBITA_ADO_AUTH`, `ORBITA_ADO_TENANT`.
- **Boards tag** on new items: `orbita` instead of `ai-flow`.
- Plugin folder `plugins/ai-flow` → `plugins/orbita`; release tags are `orbita-v<version>` from now on.

### Added
- Nothing breaks while a repo or a machine still uses the old names: the guard, the wiki copy and every skill read `.claude/ai-flow.json` and `~/.claude/ai-flow.user.json` when the new files aren't there (the new ones win when both exist), the old environment variables still work, and `create-epic` looks for epics with either tag.
- `/orbita:setup` renames the old files: each person's role file, and for a tech lead the repo's configuration, GitHub check, `.claude/settings.json` entry and `.gitignore` lines, with one "yes" and without committing. It reminds them to change the required check in the branch protection.
- The `codimersa-ia` CLI doesn't write a second configuration or a second check in a repo that still has the old ones.

### Not changed
- The marketplace name (`codimersa`), the repo (`Codimersa/ia-plugins`), the CLI (`codimersa-ia`), the Azure DevOps process name (`Scrum-AIFlow`), and the `ai-flow` tag on work items that already exist.

## [1.18.2] - 2026-12-07

### Changed
- `/ai-flow:create-epic`: when it's given text instead of an idea page, it now asks once whether to save it as an idea first (and runs `/ai-flow:idea` with the same text) or to go on to the epic. It also says so when an existing idea page looks like the same subject. Not run for real yet.

## [1.18.1] - 2026-12-07

### Changed
- `/ai-flow:setup po`: when it prepares BMAD in a repo, the PO now gets one short question in plain words ("standard Codimersa configuration, everything in Spanish, nothing is published without your approval. Go on?") instead of the list of BMAD settings. The detail is shown only if they ask. Dev and tech lead still see the settings. Not run for real yet.

## [1.18.0] - 2026-12-07

The wiki copy was run against the real wiki into a scratch folder: 15 pages, and the contract reported as not there yet. Not run for real: publishing the contract from `setup`, and `create-epic`, `assign` and `take-task` reading it from the wiki.

### Added
- The story contract can live in the project wiki, at `wiki.contractPath` (default `/Contrato-de-historias`), so every repo of a project shares one and the PO reads it where they work. `create-epic`, `assign` and `take-task` use the wiki page when it exists, then the repo's `contract` file, then the plugin's default. `/ai-flow:setup lead` offers to publish the contract to the wiki (the repo's copy if there is one, otherwise the default) and never overwrites a page that exists. `/ai-flow:context` brings the page to the local copy and lists it in `INDEX.md`. Nothing changes for a repo that keeps its contract file and has no wiki page. The engineering rules stay in each repo.

## [1.17.0] - 2026-12-07

The PO install was not run for real: the `claude plugin` commands it uses were checked to exist, not executed on a machine without BMAD.

### Added
- `/ai-flow:setup po` now installs BMAD for the PO instead of telling them how: with one "yes" it adds the `bmad` marketplace, installs `bmad-core-tools` and `bmad-method`, and installs `uv` with the machine's package manager (Homebrew or winget) when it is missing. It then asks them to restart Claude Code and run the setup again. Dev and tech lead are unchanged: nothing is installed for them unless they ask. Not run for real yet: the install commands were checked to exist in the CLI, not executed on a machine without BMAD.

### Changed
- README: the installation section is now two steps (install the plugin, say your role) with what `/ai-flow:setup` checks and asks for a PO and for a dev, side by side, and new troubleshooting rows for the role and for the wrong `gh` account.
- README: a quickstart per role at the top, the commands grouped by role, a table of what lives in the wiki (context, code map, ideas, epics), and the flow diagram redrawn with `map`, `context`, `idea` and `assign`.
- README: the install steps are now the ones of the Claude Desktop app (Code tab → Plugins → Add marketplace → Sync → Add to this computer → `/plugin install` in a Code chat), with the terminal as the alternative, and the quickstart shows what a PO and a dev can do in one table side by side.

## [1.16.0] - 2026-12-07

`map` was run once on the pilot repo (five functions), writing its pages to a scratch folder: 9 capabilities, and what the open stories ask for listed as missing. Not run yet: publishing the pages to the wiki, updating an existing map, a large repo, and the skill after its corrections.

### Added
- `/ai-flow:map`, for tech leads: analyzes the code of an existing repo and writes the project's reference in the wiki under `wiki.referencePath` (default `/Referencia`), in five pages: index, capabilities (for the PO, with a state per capability), architecture, data and integrations, and what is unfinished or missing. Every statement carries its evidence in the code, and "missing" comes only from unfinished code, from what the project's documents ask for, or from the tech lead. The index records the commit; later runs update only the areas that changed.
- `wiki-pull.mjs` brings the reference pages too, and `INDEX.md` lists them with the commit they describe.

### Changed
- `idea`, `create-epic` and `take-task` read the map: an idea is told what already exists, the PRD and each story say what is new and what extends an existing capability.
- `context` reports whether there is a map and how many commits behind the code it is.
- `setup` (tech lead) and `codimersa-ia adopt` point to `/ai-flow:map` as the next step in a repo that already has code.

## [1.15.0] - 2026-12-04

`wiki-pull.mjs` was run against a real project wiki on macOS (15 pages, exact copies, nothing fetched on the second run). `idea` and the first version of `context` were dry-run, read-only. Not run yet: publishing an idea or the context page, resuming an idea, the skills after their corrections, the program on Windows and Linux, and the mode without an Azure CLI session.

### Added
- `/ai-flow:context`: brings the project's context from the wiki to a local, read-only copy in `.ai-flow/wiki/` (ignored by git): the context page, the ideas and the epics' documents, with an `INDEX.md` and a report of what changed since the last run. The copy is made by a program, `scripts/wiki-pull.mjs`, with the Azure CLI session: it copies each page exactly and uses the wiki's git content ids to fetch only what changed. Without an Azure CLI session there is no local copy and the skills read the wiki directly. One direction only: the wiki is the source. With `write` it helps the PO write or update the context page from the template `references/project-context-template.md`.
- `/ai-flow:idea`: saves an idea in the wiki even when it isn't finished, as a draft with what is known and a "to define" list, and resumes it later. It checks the idea against the project's context, never overwrites another person's edit, and marks the idea ready when nothing is pending.
- Config key `wiki.contextPath` (default `/Contexto`). Existing configs work without it.

### Changed
- `create-epic` reads the project's context before planning and gives it to every BMAD stage, and warns when the idea it was given is still a draft.
- `setup` and the `codimersa-ia` CLI add `.ai-flow/` to `.gitignore`.

## [1.14.0] - 2026-12-04

The guard change is covered by tests. `assign` was dry-run once, read-only, on two stories that were already released: the real move on the board and a story in draft have not been run. The role is each person's own statement on their machine; the board rule that restricts the ready state to the Product Owners group (`docs/azure-boards-github-setup.md`) is what really enforces it.

### Added
- `/ai-flow:assign <id> [person]`, for POs: releases a story or bug to the devs without opening Boards. It checks the story against the contract, looks the person up in the directory, shows what will change and, with the PO's "yes", moves it from draft to ready and assigns it. It reads the item back to confirm.

### Changed
- The guard allows moving a story to `ready` on a machine whose saved role is `po` (`/ai-flow:setup po`). Everywhere else it is blocked as before, and the message says who can do it. Closing a story is still blocked for everyone: the PO closes in Boards.
- `take-task` stops on a story in `ready` that is assigned to someone else, and says who has it.

## [1.13.0] - 2026-12-04

Dry-run once as a PO and once as a dev on the pilot repo, on a machine with everything installed. Not run yet: the role question, saving the role, a machine with something missing, a repo that isn't set up.

### Added
- `/ai-flow:setup` asks the role first (PO/PM, dev or tech lead) and checks only what that role needs. A PO gets the board connection and BMAD, in plain words, with no mention of GitHub or developer tools. A dev gets `gh`, access to the repo, the git identity and the dev tool, with no BMAD. Neither changes the team's configuration; the tech lead's path is the full setup, as before. The role comes from the argument (`/ai-flow:setup po`), from `~/.claude/ai-flow.user.json` or from a question, and it never blocks a command.

## [1.12.0] - 2026-12-04

Run once, diagnosis only, on the pilot repo (a README and no agent files): it found two real faults. The fix step and the comparison between agent files have not been run yet.

### Added
- `/ai-flow:check-docs`: diagnoses whether the agent files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`) and the README still describe the project as it is: commands, paths, versions, structure, and whether the agent files agree with each other. Every finding carries the line of the document and the file that contradicts it. It reads only; it changes a file when the dev approves the fix, and never commits.

## [1.11.1] - 2026-12-03

The Azure CLI session of 1.11.0 was run for real on macOS: the server started with no browser sign-in and listed the organization's projects.

### Fixed
- The sign-in instruction is now `az login --allow-no-subscriptions` (README, plugin README, `setup` and the launcher's notes). Plain `az login` drops the session of an account with no Azure subscriptions, which is the usual case in this organization, so the plugin kept opening the browser.

## [1.11.0] - 2026-12-03

Not yet run against a real Azure CLI session: the detection is covered by tests with a stand-in `az`.

### Added
- The Azure DevOps MCP uses the Azure CLI session when there is one: if `az` is installed and can get an Azure DevOps token, the launcher starts the server with `azcli` and no browser sign-in opens. Without it, the browser sign-in is used as before, with a note on how to stop being asked on every start. `AI_FLOW_ADO_AUTH` still wins.

## [1.10.1] - 2026-12-03

Fixes from the third end-to-end run (BMAD with its questions, Superpowers with a subagent per task).

### Fixed
- Guard: a command that only mentioned the test command (a commit message, an `echo`, a report written with `cat`) was recorded as a passing test run and opened the gate on `gh pr create`. Now only the test command itself counts, optionally after `cd <dir> &&` and with `2>&1`.

### Changed
- `take-task`: board moves of Tasks go to a small subagent that answers with the states it read back, because each write returns the whole work item; the Superpowers plan and workspace stay out of the PR; subagents are told to invoke `test-driven-development` and report the real failing output; each commit carries the `Co-Authored-By` of the model that wrote it; the test command is run from the repo's root (`cd <repo> && <testCommand>` when the session's folder may differ).
- `setup` and the `codimersa-ia` CLI add `docs/superpowers/` and `.superpowers/` to `.gitignore`.

## [1.10.0] - 2026-12-03

The bundled Azure DevOps MCP runs on Windows and Linux, not only macOS. Run for real on macOS only; Windows and Linux are covered by unit tests of the launcher.

### Added
- The bundled Azure DevOps MCP now starts on Windows and Linux as well as macOS. `plugin.json` runs `node mcp/azure-devops.mjs`, a launcher that starts the pinned `@azure-devops/mcp` through the shell on Windows (where `npx` is a batch file and could not be started directly) and directly elsewhere.
- On Linux with no display (SSH, containers) the launcher signs in with the Azure CLI session (`az login`) instead of the browser.
- Optional environment variables: `AI_FLOW_ADO_AUTH` (`interactive`, `azcli`, `env`, `envvar`, `pat`) chooses the sign-in on any platform; `AI_FLOW_ADO_TENANT` sets the tenant.

### Changed
- The MCP's version and domains moved from `plugin.json` to `plugins/ai-flow/mcp/azure-devops.mjs`. Tests: `mcp/azure-devops.test.mjs`.

## [1.9.0] - 2026-12-03

Fixes from the first end-to-end run on a real board and repo (idea → epic → story → PR → sync).

### Fixed
- The guard looked for `.claude/ai-flow.json` only in the session's project folder. A session opened in a parent folder, working on the repo through `cd <repo> && ...`, had no guard at all: `gh pr create` went through without the tests. It now finds the repo from the folder the call runs in (a leading `cd <path>` in the command, then the call's working folder, then the project folder), looking up through parent folders.

### Changed
- `take-task` writes to Tasks in batches (`update_batch`) instead of one call per Task, and verifies them asking only for state and assignee. Each write returns the whole item, so moving nine Tasks one by one cost more context than the code.
- `create-epic` sizes the idea first: one that fits in a single story can be published as a standalone story, written by the PO agent alone, without a PRD or an epic. The PO chooses; the default is still the full epic.
- `setup` and the CLI add `_bmad/` and `_bmad-output/` to `.graphifyignore`. Without it BMAD's scripts filled the code graph (792 nodes against 40 in the pilot repo) and buried the repo's code.

## [1.8.1] - 2026-12-02

### Fixed
- The guard judged an `update_batch` call as one item with no id, so closing several Tasks in one call was blocked with "type isn't known yet". Each entry is now checked against its own work item. Found in the first run against a real board.

## [1.8.0] - 2026-12-02

The code graph (Graphify) goes from "use it if it's there" to concrete steps. Still optional: without `graphify` on the machine, the skills skip it.

### Changed
- **`take-task`**: before planning, updates the graph for the branch (`graphify update .`, or `graphify extract . --code-only` the first time) and asks it what the story touches (`graphify query`, `affected`, `explain`), keeping a map of files, callers and tests for the plan. Before the PR, checks the callers of what changed (`graphify affected`) and flags the ones without a test.
- **`create-epic`**: gives the architect and the PO agent the repo's central modules (`graphify god-nodes`) and the code the epic would touch, so the design names real modules and stories that touch the same one are marked as dependent.
- **`setup`**: new step 4b offers to build the graph (local, no API key), keeps `graphify-out/` out of git and says how to install Graphify when it's missing. It doesn't run `graphify claude install` or `graphify hook install`.
- **CLI**: adds `graphify-out/` to `.gitignore`.

The graph is each dev's local copy, rebuilt from the code in seconds; it isn't committed. Checked against Graphify 0.9.108.

## [1.7.0] - 2026-12-02

Three ideas taken from similar plugins (dev-process-toolkit, linear-forge). Works with the existing config; the test gate stays off until a repo sets `testCommand`.

### Added
- **Test gate before the pull request.** New optional `testCommand` in `.claude/ai-flow.json`. With it set, the guard blocks `gh pr create` until that command has passed on the current code: it records a hash of the working tree when the command succeeds and compares it when the PR is opened. A changed or new file, a failed run, an interrupted run or a run with its exit code masked (`;`, a pipe, `|| true`) doesn't count. `/ai-flow:setup` asks for the command; the CLI fills it in with the one it detects.
- **Board writes are checked.** After a state change, the guard compares the state the board returns with the one that was asked for and tells the agent when they differ. The skills now read every item back after changing or creating it (`take-task`, `sync`, `create-epic`), and look for an item before re-creating it after a failed or timed-out call.
- **Work outside the story** (`take-task`): what the dev finds that the story doesn't cover becomes a new work item in the draft state, tagged `ai-flow; follow-up`, related to the story and listed in the PR. Created only with the dev's yes; the PO decides when it's done.
- Tests for the guard hook (`plugins/ai-flow/hooks/guard.test.mjs`, 36 cases): closing keywords in commits and PRs, guarded story and bug states, Tasks, unknown types, the type cache and the cases where the guard must stay out of the way. `npm test` now runs them with the CLI's tests.

## [1.6.0] - 2026-12-01

### Added
- `codimersa-ia` CLI (`cli/codimersa-ia.mjs`, run with `npx github:Codimersa/ia-plugins`):
  - `new <name>` creates a repo with the flow's files and a first commit; `--github` also creates the private GitHub repo.
  - `adopt [path]` analyzes an existing repo (stack, commands, migrations, CI, ADRs), adds the flow's files and prefills the engineering rules with what it found. `--dry-run` only reports. It never overwrites existing files or commits.
- Root README: Mermaid diagram of the whole flow, including bugs.

### Changed
- `setup` completes a partial `.claude/ai-flow.json` (as written by the CLI) instead of only creating a missing one.

## [1.5.0] - 2026-12-01

### Added
- `/ai-flow:sync`: finds the dev's in-progress stories and bugs whose pull request is merged and moves them to pending acceptance in one go, closing their Tasks and commenting for the PO.
- Bugs: `take-task` accepts a Bug (`workItemTypes.bug`). It starts from a test that reproduces it, uses a `fix/` branch and a single Task. The story contract has a section for bugs. `setup` enables it only if the Bug type has the flow's states.
- The PR description ends with an "After the merge" checklist that points to `/ai-flow:sync`.

### Changed
- Tasks in Boards: one per acceptance criterion plus one `PR and review`, instead of one per plan step.
- `take-task` stops on an Epic or Feature and asks which story to take.

## [1.4.0] - 2026-12-01

### Added
- Guard hook (`hooks/guard.mjs`): blocks the agent from moving a story to the `ready` or `closed` state and from writing closing keywords before `AB#<id>` in commits and PRs. Tasks can still be closed by the dev. Active only in repos with `.claude/ai-flow.json`.
- `create-epic` checks Boards for an existing epic and stories before publishing, so a re-run continues instead of duplicating.

### Changed
- The bundled Azure DevOps MCP is pinned to `@azure-devops/mcp@2.11.1` and limited to the `core`, `work`, `work-items`, `wiki` and `search` domains.
- `take-task` identifies the dev by the account signed in to the Azure DevOps MCP (WIQL `@Me`), not by `git config user.email`.
- `setup` always declares the `codimersa` marketplace (`Codimersa/ia-plugins`) and `ai-flow@codimersa` in the repo's `.claude/settings.json`.
- READMEs: the marketplace repo is `Codimersa/ia-plugins` on GitHub.

## [1.3.0] - 2026-12-01

### Added
- The plugin ships the Azure DevOps MCP (`codimersa` organization). Repos no longer need it in `.mcp.json`.
- `references/engineering-rules-template.md`: starting point for the repo's engineering rules. `setup` offers to copy it; `take-task` warns while it still has `TODO`s.
- Marketplace `README.md` in Spanish for the team: install, roles, update, troubleshooting, maintenance.

### Changed
- Skills accept both tool prefixes: `mcp__plugin_ai-flow_azure-devops__*` (from the plugin) and `mcp__azure-devops__*` (from a repo's `.mcp.json`).
- `setup` offers to remove a duplicate `azure-devops` entry from the repo's `.mcp.json`.

## [1.2.1] - 2026-12-01

### Fixed
- Story contract: acceptance criteria use BMAD's own format (numbered bold name, the requirement it covers, **Given / When / Then** in bold) instead of `gherkin` blocks with `Scenario:`. Removed the reference to TEA, which isn't part of the flow.

## [1.2.0] - 2026-11-30

### Added
- Azure DevOps wiki support. `create-epic` takes a wiki page (URL, path or a name under `wiki.ideasPath`) as input and publishes the approved PRD, UX design and architecture under `wiki.epicsPath`, with an index page that lists the work items. `take-task` reads the wiki pages linked in the story. `setup` detects the project wiki.
- `blocked` state: `take-task` moves the story there with a comment approved by the dev, and resumes from it.
- Tasks in Boards: `take-task` creates one child Task per task of the approved plan (`createTasks`) and moves them through `taskStates`.

### Changed
- Process-agnostic: `setup` detects the story type (`Product Backlog Item`, `User Story` or `Issue`) and maps the real states to the flow keys. New config keys `workItemTypes`, `taskStates`, `createTasks` and `wiki`.

## [1.0.0 – 1.1.x] - 2026-11

### Added
- First versions: `setup`, `create-epic` (BMAD → Azure Boards) and `take-task` (Superpowers or Spec Kit, TDD, GitHub PR), the story contract, the config template and the `ai-flow-checks` GitHub check. Not tracked in detail.
