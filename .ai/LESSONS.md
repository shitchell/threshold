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

L-06 · 2026-12-27 · M1-P1 (M1-07, 09, 10, 11) · scope: any-project
observed: every breaker of the phase's four Open chunks left failing files — M1-07 three, M1-09 one, M1-10 two, M1-11 three (8 red of 10 tests) — each on behaviour its entry names nowhere (what a client sends, what a rule throws or returns, a name that is also a word); the 14 review files hold 1 high. From M1-09 on the count rose 1, 2, 3.
cost: 4 counted re-dispatches (M1-07b, 09b, 10b, 11b) and 4 second review rounds: every Open chunk took two implementer dispatches
therefore: PLAN: an Open chunk's estimate holds a fix and a second round; or its entry gives one Check line of hostile input for each seam it opens, so that the first dispatch tests it. For `.ai/routing.md` section 4 ("highs rising") the count is in `.ai/reports/M1-P1.md`, for the PM

L-07 · 2026-12-27 · M1-07, M1-11 · scope: any-project
observed: one frame (a `hello` whose secret is longer in bytes than in characters) and later a Game's rule, in three ways (a throw with no words, a rejected promise, bytes in its state), each ended the server's process for every traveler; after the fix one way is open (`M1-11.review2.md`: a promise made and not handed over, `batch.ts:39`). `M1-07.review1.md` marked its finding `any-project`.
cost: part of M1-11b and its second review round; one medium open
therefore: the plan or the contract, once: "nothing a client sends and nothing a Game's function does ends the server's process", with a Check line in each chunk that opens such a seam (guardrail G-03 holds the move until then)

L-08 · 2026-12-27 · M1-P1 · scope: any-project
observed: the phase had four tool changes and one `[cannot]` fix against PLAN's cap of two; the two above the cap each took a `needs-pm` question (2 of the 3 a phase may ask), and both were for a run that outlived the harness's 180 s foreground limit once tests drove real processes (`gate chunk` 233 s in M1-09's worktree; C2 115 s for 601 tests). `bite --breaks` outliving a call is open after two changes: nine reports, 40 wait calls. A member's bite through `gate chunk` took 3 m 44 s.
cost: two manager relaunches (managers 2 and 3); 58 wait calls reported by workers (40 on `bite`, 18 on `gate`)
therefore: PLAN section 2 rule 9: a tool whose run outlives one foreground call is fixed at once and outside the cap, as a `[cannot]` is; and the cap of a phase that brings the first real processes is more than two

L-09 · 2026-12-27 · M1-P1 · scope: this-project
observed: 25 of the 79 findings in the phase's 14 review files say "preventable by plan" (none 41, testing 8, contract 5, brief 0); most say that an entry leaves unsaid what a neighbouring chunk needs — the shape of a subcommand file, the one file that declares settings, which chunk builds a block's schema and words. The text client's own tables (`modules/text/print.ts`) grew in three chunks running (M1-07, 10, 11), found by three reviews.
cost: no re-dispatch; 3 findings open at `modules/text/print.ts` (1 low, 2 medium)
therefore: PLAN: an entry built beside or before another names the shape or the file they share; the `status` block of ARCH 6.1 gets a chunk (guardrail G-02 holds the move until then)

L-10 · 2026-12-27 · M1-12 · scope: this-project
observed: since M1-P1-T4 the gate prints a line as each member ends, and `bite "C4 load" … --by 'gate chunk M1-11 | awk …'` took its red line from one of them: the record of 2026-12-27 first read `broken → red: ended: C5 proof  pass`. With `2>/dev/null` after `gate chunk M1-11` the same cycle recorded `C4 load  FAIL  5 of 7 accepted`. The verdict was right both times (the exit code); the first record's words were not.
cost: one bite cycle made again (3 m 44 s, 2 calls); one record line annotated by hand
therefore: `bite`: the red line of a `--by` cycle is the last line of the command's stdout; and a "done when" that changes what `gate` prints names `bite --by` over the gate as one of its cases (T4's did not)
