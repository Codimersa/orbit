---
name: security-review
description: For tech leads and devs. Reviews code that already exists for security problems (a pull request, a branch, a commit range or a folder) with the reviews the repo has turned on (Trail of Bits' differential review, OWASP's code review), shows what it found with file, line and severity, and with the user's approval files each finding in Azure Boards as a draft for the PO. Reads only, never fixes code and never tests a running system. Use when someone says "security review", "review this PR for security", "audit this module", "is this branch safe to merge" or "check the sign-in code for vulnerabilities".
argument-hint: "<pr number or URL | branch | base..head | folder>"
---

# Review existing code for security

Talk to the user in their language (the team works in Spanish).

**Azure DevOps tool names.** This plugin ships the Azure DevOps MCP, so its tools are named `mcp__plugin_orbit_azure-devops__<tool>`. If the repo also configures it in `.mcp.json`, they appear as `mcp__azure-devops__<tool>`. Below they are written as `mcp__azure-devops__<tool>`: use whichever prefix is available, with the same tool name and parameters.

**Repos from before the rename.** This plugin was called `orbita` (versions 2.x) and, before that, `ai-flow`. If `.claude/orbit.json` is missing, the configuration is `.claude/orbita.json`, or else `.claude/ai-flow.json` (same keys): read it, go on, and say once that `/orbit:setup lead` renames it. The same goes for `.claude/orbita.local.json` or `.claude/ai-flow.local.json`, and for the person's `~/.claude/orbita.user.json` or `~/.claude/ai-flow.user.json`. Don't rename them yourself outside the `setup` skill.

This is the review for code that is already written: a pull request someone else opened, a branch before a release, a module nobody has looked at in a while. A story in progress doesn't need it: `take-task` reviews its own branch before the pull request.

**Fixed rules:**
- **Read only.** Never change, commit, push, merge or comment on code here, and never check out another branch or commit, stash or reset: read other versions with `git show` and `git diff`. Fixing a finding is a story or a bug of its own, taken with `/orbit:take-task`.
- **Never against a running system.** The review reads code and git history. Don't probe, scan or send test payloads to a shared, staging or production environment, and don't run a proof of concept against one.
- **One "yes" before writing to Boards**, after showing the findings. Work items are created in the `draft` state: only the PO moves them.
- **A finding's details stay inside the team:** in the local report and in its work item. Never in a pull request, a commit message, the wiki or a public issue. Never paste a secret's value anywhere: say where it is.
- When the repo's engineering rules (the `rules` path) speak about a point, they decide what counts as a problem here.
- If the plugin's guard or a permission rule refuses a call, don't look for a way around it: tell the user.

## 1. Prepare

1. Read `.claude/orbit.json`. If it doesn't exist, run this plugin's `setup` skill and come back.
2. Read the "Security" section of the engineering rules file, if there is one.
3. See which reviews this session has, by the exact names in your skill list:

   | Review | Skill | On when | Good for |
   |---|---|---|---|
   | Deep review | `differential-review` (it may show as `differential-review:differential-review`) | `securityReview` is `trailofbits` | A change: what it removed, who it reaches, what an attacker could do with it. |
   | Code review | `code-review-security` (it may show as `code-security-skills:code-review-security`) | `security` is `owasp` | A change or a folder, by class of vulnerability, at the level in `asvsLevel`. |

   With neither, say so in one line (`/orbit:setup lead` turns them on) and do the review yourself, along the list in step 3. The report then says no guide was used.

## 2. What to review

The target comes from `$ARGUMENTS`. If it's empty, ask.

| Target | How to read it |
|---|---|
| A pull request (number or URL) | `gh pr view <n> --repo <repository> --json number,title,url,state,baseRefName,headRefName,headRefOid` and `gh pr diff <n> --repo <repository>`. For its history, `git fetch origin <headRefName>` (it changes no file of the working tree) and read `origin/<baseRefName>...FETCH_HEAD`. |
| A branch | `git diff <baseBranch>...<branch>` and `git log <baseBranch>..<branch>`. |
| A commit range (`base..head`) | As given. |
| A folder or a file | The code as it is now. There is no change to compare, so the deep review doesn't apply. |

- **Too big to review well** (more than about 50 changed files, or a folder with more than about 200): don't pretend. Search it for the sensitive areas (sign-in, permissions, payments, cryptography, parsing of outside input), show them and ask which to review first.
- Before starting, say what is in and what is out: the target, the base, the number of files.

## 3. Review

Choose by target and by what step 1 found:

- **A change, with the deep review:** invoke `differential-review` on it. Tell the user first that the skill asks for approval once and then runs commands and writes files without asking; without their approval, use the next option. While it runs: never check out another commit or branch (its method compares with the base version: read it with `git show <base>:<path>`); have its report written under `.orbit/security/`, not in any other folder of the repo, the Desktop or the home folder; use its method and leave out the patterns that don't apply to this repo's language (its examples come from smart-contract audits); do by hand the parts it hands to skills that aren't installed (`audit-context-building`, `issue-writer`); and a proof of concept is written, never run.
- **A change without it, or a folder:** invoke `code-review-security` on that change or folder only, at the level in `asvsLevel` (2 if the key is missing).
- **A high-risk change with both** (it changes sign-in or sessions, who is allowed to do what, money or payments, cryptography or secrets, or it removes or weakens a check): the deep review first, then the code review on the same change. Say which review each finding came from.
- **Neither:** read the target yourself, in this order: input from outside that reaches a query, a command, a file path or a template; sign-in and sessions; who is allowed to do what, and whether each entry point checks it and checks who owns the record; secrets and cryptography; files and uploads; personal or financial data in logs, errors and responses. For a change, also: checks that were removed, and changed code that no test covers.

What this review leaves to others: secrets in the history and dependencies with known vulnerabilities belong to the repo's `orbit-security` check in CI. Say whether the repo has it (`.github/workflows/orbit-security.yml`). The OWASP plugin's `secrets-scan` and `api-security-review` aren't used here; the repo's settings block them.

**Confirm before you report.** For each critical or high finding, follow the code from where outside input or a caller comes in to the line in question. If you can't show that path, it's "to confirm", not a finding.

## 4. Report

The full report is a file under `.orbit/security/`, named with the date and the target (`2026-03-14-pr-412.md`). Git ignores `.orbit/`; check with `git check-ignore -q .orbit/security`, and if it isn't ignored, say so and tell the user not to commit the file. When the deep review already wrote its report there, add to that file instead of writing a second one.

In the chat, keep it short:

- One line with the result: how many findings of each severity, and what was reviewed (target, commit, number of files).
- A table: severity, where (`file:line`), what is wrong in one sentence, what it allows, confirmed or to confirm, and which review found it.
- What was not reviewed, and why.

## 5. File the findings

Ask which findings to file in Boards: all the confirmed ones, some, or none. With a "yes":

1. **Look for the ones already filed.** `mcp__azure-devops__wit_query`, action `wiql`: `SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project AND [System.Tags] CONTAINS 'security' AND [System.Tags] NOT CONTAINS 'bmad' AND [System.State] <> '<states.closed>'` (a planned story that touches security carries `security` too, next to `bmad`: it isn't a finding), then read the titles (`wit_work_item`, action `get_batch`). Show a finding that is already there as "already filed" with its ID and state, and don't file it again.
2. **One work item per root cause**, not per line: the same missing check in five handlers is one item that lists the five.
3. **Create it** with `mcp__azure-devops__wit_work_item_write`, action `create`: type `workItemTypes.bug` when bugs are configured, otherwise `workItemTypes.story`. Fields:
   - `System.Title`: `Security: <what is wrong> in <area>`.
   - `System.Description` in `Markdown`, written for the PO: what is at risk, in plain words; where (file and line); the severity and why; how it was found (the review, the date and the commit reviewed); and what a fix has to guarantee, written so it can become the acceptance criterion. For a bug, use the story contract's bug sections. Say what an attacker could do, not the steps to do it: those stay in the local report.
   - `System.State` = the configured `draft` state. Never `ready`: the PO decides if and when it's fixed.
   - `System.Tags` = `orbit; security`.
4. **Link it** when the target was a pull request or a branch that names a story (`AB#<id>`): `mcp__azure-devops__wit_work_item_link_write`, action `link`, type `related`.
5. **Read each one back** (`wit_work_item`, action `get`): the state is `draft` and the tags are there. A call that returns without an error isn't proof.

If a call fails or times out, don't retry in a loop, and query for the item (same title) before creating it again: it may exist.

A critical finding in code that is already in production doesn't wait in a backlog: tell the user to take it to the tech lead and the PO today, in person or by message, and say that filing it isn't the escalation.

## 6. Wrap up

Show a table of what was filed: ID, severity, title and link (`https://dev.azure.com/<organization>/<project>/_workitems/edit/<id>`). Then remind the user:

- The PO decides the priority and moves each item to `ready`.
- A dev fixes it with `/orbit:take-task <id>`, starting with a test that fails because of the problem.
- The report file is local and stays out of git.
