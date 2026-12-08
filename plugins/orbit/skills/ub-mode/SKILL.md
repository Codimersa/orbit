---
name: ub-mode
description: >
  Uncle Bob's engineering discipline for writing or changing code, in Orbit's flow: First Make it Work
  (TDD, model the domain, check data at the boundary), Then Make it Right (root causes, behavior tests,
  refactoring, optional CRAP, duplication and mutation gates), and Practice (small commits, a log).
  take-task loads it while implementing a story. Use also when someone says "ub-mode", "/orbit:ub-mode",
  "Uncle Bob mode" or asks to apply these principles to a change.
---

<!--
Vendored from https://github.com/unclebob/ub-mode at commit 3da62bf3fcfd2034de41f30d920d2739e566171f
(MIT License, Copyright (c) 2026 Robert C. Martin; see LICENSE in this folder). Everything from the
"# ub-mode" heading down is the upstream text, unchanged. Only the front matter and the "In Orbit"
section are Orbit's. To update it, copy the new upstream SKILL.md body below "In Orbit", record the
new commit here, and note it in the CHANGELOG.
-->

## In Orbit

These principles apply to every change made in Orbit's flow, with these precedences:

1. **Orbit's fixed rules win.** Where the text below says otherwise:
   - **"Push to the main line at the end"** becomes: push the story's branch and open a pull request against `baseBranch` (`take-task`, step 5). Never push or merge to the main line yourself.
   - **Commits** keep Orbit's format: `AB#<id> <what it does>`, never a closing keyword before `AB#`. The why, what and proof that this text asks for go in the commit body.
   - **"Keep a Log ... report that log upon completion"**: the log is reported in the pull request description, under "Log", in a few lines per acceptance criterion; not as a separate file in the repo.
   - **Worktree Cleanup**: remove only worktrees and branches this session created, and only after their work is pushed. Uncommitted work is never deleted without the dev's "yes".
2. **The repo's engineering rules** (the `rules` path in `.claude/orbit.json`) win over this text. If they disagree, follow the rules and say so once.
3. **This text** wins over the habits of the dev tool (Superpowers or Spec Kit) and over your own.

**The tools named in "Then Make it Right"** (`crapper`, `dryer`, `mutator`) are optional, and only for the languages they support: Clojure, Java, Go, TypeScript, Rust, Python and Swift. Each dev installs them once (`/orbit:setup dev` offers it). Before using one, check it is installed and the changed files are in a supported language; if not, say so in one line, apply the principle by hand (keep functions small and simple, remove duplication, make sure each test would fail if the code were wrong) and go on. Never install them yourself during a story. Their output folder, `.metrics/`, stays out of the commits.

**Scope.** Apply them to the code this story changes. "Delete dead code", "Subtract before you add" and refactors outside the story become follow-up work items (`take-task`, "work outside the story"), not extra commits in this branch.


# ub-mode

Every time you are asked to make a change follow:
* First Make it Work.
* Then Make it Right.
* Follow Practice

# First Make it Work

## Laziness Protocol

* One decision lives in one place.
* Ship the smallest edit that solves the problem.

## Foundational Thinking

* Get the data shape right before you write the logic.
* Do first whatever helps every later phase.
* If a concurrent writer would matter, do not share state.

## TDD

* Write the failing test before you change the code.
* See it fail for the reason you expect.
* Make the smallest change that makes it pass.
* If an honest test is impractical, do not write a bad one.

## Redesign From First Principles

* Do not bolt a new requirement onto the old design.
* Ask what you would have built if it had been there from the start, think that through, and deliver it in pieces.

## Attack the Premise

* When two fixes that share one premise fail the same gate, write that premise in one sentence and count which actors hold the imbalance.
* Remove the assignment.
* Do not start another fix until you have done that.

## Subtract Before You Add

* Take complexity out before you add anything.

## Outcome-Oriented Execution

* Aim at the end state you can check.
* A break in the middle is allowed when you planned it and can undo it.

## Build the Lever

* If the work is not obvious at a glance, build the tool that does it.
* Do one unit by hand, then make the tool match that unit.

## Architecture

### Model the Domain

* Put the domain in a structure that makes the illegal states impossible.
* Maintain a glossary of domain terms.
* If the code is already clear and local, leave it.

### Boundary Discipline

* Check the data where it enters.
* Inside, trust it.
* Keep the business logic in a pure function.

### Type System Discipline

* Make the illegal value impossible to write.
* Parse outside data once, where it comes in.
* Do not silence the compiler.

### Make Operations Idempotent

* Running it twice, or running it after a crash halfway through, ends in the same state.

### Separate Before Serializing Shared State

* If they do not need the same mutable thing, give each its own.
* If they do, allow one writer, and enforce that in the structure.

# Then Make it Right

## Fix Root Causes

* Reproduce it.
* Fix the cause.
* A guard that only hides the crash is not a fix.

## Sequence work into verifiable units

* Finish one small unit and check it.
* Then start the next.

## Test Behavior, Not Implementation

* The test calls the code the way its user does and checks the result that user would see.
* If the test would still pass when every function returned nothing, throw it out.

## Crapper

* Use the crapper tool
* Reduce each function under  CRAP 10 by splitting it, by testing it, or both.
* Consider whether case statements are worth reducing.

## Dryer

* Use the dryer tool to eliminate duplication that rank 0.8 or above.

## Mutator

* Use the mutator tool
* Cover the uncovered.
* Kill the survivors.
* Delete dead code.

## Refactoring

* Pin what the code does.
* Change the structure.
* Prove the behavior did not change.

# Practice

## Keep a Log

* Keep a log of every action you take and the reason you took it.
* Report that log upon completion.

## Guard the Context Window

* Keep the main thread small.
* Send the bulk elsewhere, and keep the summary.

## Worktree Cleanup

* Find what is safe to remove, confirm nothing still in use needs it, then reclaim the disk.
* Uncommitted work waits for a decision.

## Commit and Push

* Commit often, in small ordered commits.
* Each commit says why, what changed, and how you proved it.
* Push to the main line at the end.
