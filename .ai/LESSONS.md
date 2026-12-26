# Lessons — what this build learned that a later build should not pay for again

**This file starts empty. It collects what the v0 build learned about building with agents — not about Threshold's
design, which lives in the `.gvp/` library, and not mistakes of one chunk, which live in `.ai/guardrails.md`.** It
is a queue: the build agents add lines, and whoever reflects on a milestone decides what each line becomes.

## How this file changes

- **Who writes.** The phase manager, in its closing chunk. The PM, when it writes a milestone report. A worker
  never does; a worker's lessons reach here through its result and its FRICTION block.
- **What earns a line.** A review finding whose scope is `any-project`. Something that cost far more than its
  estimate, with the number. A rule in a brief that was broken although it was written down, and what would have
  caught it. A tool or a step that turned out not to be needed. A place where two documents disagreed and what the
  disagreement cost.
- **Its form.** One entry, at most four lines:

  `L-NN · <date> · <phase or chunk> · scope: this-project | any-project`
  `observed: <what happened — a command, a count, a file; not an opinion>`
  `cost: <tokens, re-dispatches, or "none yet">`
  `therefore: <the change it suggests, and where: a brief, the plan, a gate, a tool, the ai-infra skill>`
- **Observations only.** A line says what was seen. A guess about cause is marked as a guess.
- **Nothing is generalised here.** A build agent does not turn a lesson into a rule, edit the `ai-infra` skill or
  open a failure-mode category. Entries with scope `any-project` are carried to
  `/home/guy/code/git/github.com/shitchell/ai-infra/registry/LESSONS.md` by the top session, after a milestone,
  with the owner's say.
- **The older file** `docs/LESSONS.md` holds the prototype's lessons of 2026-07. It is source material and is not
  continued here.

## Entries

L-01 · 2026-12-26 · M1-02, M1-P0-T1 · scope: any-project
observed: `gate`'s C2 read Vitest's report (failed 0) and passed while Vitest itself exited 1; review 1 of M1-02 found it (high) and M1-02b fixed it. The same reading was found again in `bite`'s copy form (review 1 of M1-P0-T1, medium, open).
cost: 1 re-dispatch and a second review round
therefore: a design row for a check built on a runner says "the process exits 0" first (TESTING section 4; done for C2 in `.ai/gates.md`); guardrail G-01

L-02 · 2026-12-26 · M1-P0 · scope: any-project
observed: where the Agent tool is async, manager 1 kept its turn open with wait calls: 54 of its 100 tool calls, and a handover with nothing failed. Manager 2 ended its turn after each launch (PM answer 1) and was resumed by each notice with its context intact: eleven such stops, no wait call, two chunks, a tool change, a repair dispatch and the closing chunk in about 60 calls.
cost: one handover (manager 1's)
therefore: `.ai/agents/phase-manager.md` section 5 step 2 says "launch, then end your turn; the notice resumes you" in place of "in the foreground"

L-03 · 2026-12-26 · M1-P0-T2, M1-06 · scope: any-project
observed: twice the manager wrote a command into a record without running it once: the example of M1-P0-T2's DECISIONS line (`gate phase` is red in every copy, a fact already in the state file) and the `--by` command of five bite cycles (`tee /dev/stderr` fails under `bite`).
cost: a worker returned `partial` (2 of its calls, 4 of the manager's, an amended entry); five records withdrawn and an 8-minute run made again
therefore: `.ai/agents/phase-manager.md` 5.7 and 7.2: run an example's command, and a `--by` command, once by hand before it is written down

L-04 · 2026-12-26 · M1-03, M1-06 · scope: this-project
observed: `tests/critical.md` had no test id for M1-03's entry at the phase close: M1-02 made the file beside M1-03, and neither M1-03's `left:` line nor M1-04's dispatch named it. Only the closing walk by hand found it.
cost: 1 counted dispatch (M1-03b, 86k tokens)
therefore: PLAN section 2 rule 2: the last building chunk of a phase also fills the entries of `tests/critical.md` whose chunk has landed; or `gate phase` prints such an entry that still reads `—`

L-05 · 2026-12-26 · M1-02, M1-03, M1-04 · scope: any-project
observed: a Check line that no unit test can prove (a `pnpm install`, a `gate` run) still needs a test id for C5, so two chunks cited stand-in tests that stay green where the Check fails (review 1 of M1-02 and of M1-04, both low, both "preventable by plan"); three implementers asked which test goes there.
cost: none yet; 2 calls each to three workers
therefore: PLAN section 2 rule 2: "A Check line that is itself a `gate` run is proven by that run: it is not copied into `<chunk id>.list` and takes no test id"
