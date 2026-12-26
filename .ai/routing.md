# Routing — which kinds of work get how much validation

Written 2026-12-26 by Claude (the operating-files agent of the plan workflow); the owner has confirmed none of it.
Transcribed from `docs/v0/TESTING.md` section 4 and `docs/v0/PLAN.md` section 2, rule 3. **Each chunk's route is
printed in its PLAN entry, and that entry is the authority.** This file says what a route buys, how to route work
the plan did not foresee, and who may change a route.

## 1. The rule

**How much validation a piece of work gets is set by how many defensible readings it has, not by its size. Ask:
"if five competent builders did this independently, how many materially different results would come back, and
could I tell which was right?"** A worker never chooses its route. The plan sets it; the phase manager may raise it.

| Route | For | Gets | Extra spend |
|---|---|---|---|
| **Forced** | one right answer: the workspace, library content, a Game copied from `_proof-v2` | C1–C6. No review, no test-first | none |
| **Bounded** | one module with a clear contract: an effect type, a metric kind, a `words` entry, a tool of TESTING section 2 | test first; C1–C6; C7 with one reviewer | about 2M tokens |
| **Open** | what later chunks stand on: the dispatcher, `project()`, the loader, a spine, the wire, the scenario runner | test first; C1–C6; C7 with one reviewer and one breaker. In a chunk cut before M1-17 has merged the breaker writes Vitest files against the in-process text client (PLAN section 2, rule 3) | about 6M tokens |
| **Novel** | nobody knows what right looks like: the `go to` pilot (M4). None in milestone 1 | a spike against one fixture level first; then as Open | the spike |

Milestone 1 as PLAN routes it on 2026-12-26: 2 Forced, 11 Bounded, 15 Open, 0 Novel, and 6 closing chunks that
are the phase manager's own work. If a count here and PLAN disagree, PLAN is right.

## 2. Work the plan did not list

**Everything that comes up during the build has a route here, so nobody improvises one.**

| Work | Route | Note |
|---|---|---|
| A continuation of a chunk that ran long (`M1-07b`) | the chunk's own route | the review covers the whole chunk, once it is whole. Not counted against the dispatch cap; at most two a chunk (PLAN section 5, stop 7) |
| A fix after a review finding | the chunk's own route | reviewed again, as round 2, by a reviewer given the round-1 findings. No second breaker: the breaker's failing files are now tests |
| A fix after a failed check or a failed merge-tree gate | the chunk's own route | reviewed as the chunk would be |
| A tool change from the friction count | Bounded | id `<phase>-T<k>`. Scheduled at the chunk boundary where the evidence repeated (TESTING 5, rule 2; PLAN section 2, rule 9), before the next chunk is cut. Its "done when" and one example with its output are written first, as its line in `.ai/friction/DECISIONS.md`, and that file is committed by name before the worktree is cut. At most about 3k tokens of code, at most two a phase; more is the PM's (`needs-pm`). Raised to Open when every later test will stand on it |
| The fix for a `[cannot]` report | Bounded | id `<phase>-C<k>`. Dispatched at once, before any chunk that depends on it; its DECISIONS line (the report it answers, its "done when", one example with its output) is written and committed first. Outside the tool-change cap. At most about 3k tokens of code; more is the PM's (`needs-pm`) |
| A test that `bite` showed cannot fail | Bounded | goes back as the next lettered dispatch of the chunk that wrote it |
| A merge conflict between two chunks that ran side by side | Forced when both sides' additions are simply kept; otherwise the later chunk's route | done by a worker in the later chunk's worktree; counted in the phase report (PLAN risk 9) |
| One repair chunk after a failed phase gate | the route of the chunk that owns the failing piece | one repair only (PLAN section 5, stop 3) |
| A change to a contract type, or to a user requirement | none — it stops | PLAN section 5, stop 4. A new comment or a new optional key in the contract is the PM's call: asked with `needs-pm`, recorded in `.ai/residue.md` section C, and routed Open |
| A question that PLAN gives to the PM (`needs-pm`) | none | the phase manager writes one question in its state file and returns; the PM answers in that file and in `.ai/residue.md` section C, then relaunches a manager in `resume` mode. At most three a phase (PLAN section 5, stop 8) |
| A reading task for a manager (M1-12's read of ARCH against what runs) | none | a worker reads and returns at most ten lines; it changes nothing |
| The cold play (M1-34) | none | `.ai/testing-strategy.md` section 5 |
| Edits to `.ai/` state, progress and report files | Forced | no review. `.ai/gates.md` and this file change only by the PM |

## 3. Raising and lowering

**A route goes up on a named signal and does not come down during milestone 1.** Review is the instrument that
measures how good the instructions are; turning it down before it has come back clean removes the instrument.

Raise by one route when any of these holds:

- **The tripwire**: a worker on a Forced chunk meets a real choice — two results a competent builder could defend.
  The worker stops and returns `rerouted`; the phase manager re-dispatches it as Bounded.
- Later chunks will stand on the shape of this one, and the plan did not say so.
- The work is a tool. A tool has no natural end; it needs its "done when" before it starts.
- A wrong answer would show only after dependent work had merged.

Lower: not in milestone 1. If the PM believes a route is waste, it writes one line in `.ai/residue.md` with the
evidence (for example: three Open chunks in a row with no finding from the breaker) and leaves the route as it is;
the question goes in the milestone report for whoever plans milestone 2.

## 4. Reading what review finds

**A finding is first a fact about the instructions, and only second about the code.** Each finding says what would
have prevented it: the brief, the plan, the contract, the testing design, or nothing (`none` is a real answer, and a
reviewer who never uses it is not applying the question). At each phase close the phase manager counts the phase's
review files by category:

- the same category twice, preventable by the brief or the plan: strengthen `.ai/guardrails.md` (its header says how);
- high findings rising from one chunk to the next: a property with no bound. Stop adding review; go to the PM with
  the count, so that the instruction is bounded, not the instance patched;
- a finding with no observable consequence is not a finding and is not counted.
