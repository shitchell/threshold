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

L-11 · 2026-12-29 · M1-P2 (M1-14, 15, 17, 18) · scope: any-project
observed: all four Open chunks of the phase needed a second counted dispatch and a second review — three after the breaker's failing files (M1-14 one, M1-17 three, M1-18 two) and one after a reviewer's high (M1-15); with M1-P1 (L-06) that is eight Open chunks of eight in two phases. No fix failed its second review.
cost: 4 re-dispatches and 4 second reviews in this phase. For M1-18 alone the harness reported 129k and 136k `subagent_tokens` for the fix and its review (what that number counts is not known to the manager; the others were not noted).
therefore: the plan's line for an Open chunk should hold one fix dispatch and one second review as the expected case (PLAN section 1's estimates, for whoever plans milestone 2); stop 7's cap of three counted dispatches then leaves one spare, not two.

L-12 · 2026-12-29 · M1-P2 · scope: any-project
observed: 20 of the phase's 94 friction lines are `wait` (45 calls) and 24 name `gate`. `gate chunk` took 187 to 245 s at the root at a load under 3, and a call over 180 s is moved to the background whatever its timeout. T4 measured that the run is bound by processor-seconds (about 1300), so no further split brings it under 180 s; four workers of one chunk then asked for the report in a file the gate names.
cost: 1 to 4 calls of every implementer and reviewer; two of the phase's four tool changes (T3, T4) went to the gate's length.
therefore: where the harness has a hard foreground limit, a check that cannot end inside it writes its report to a file and prints the path and its pid first, from the day it is built (TESTING 2, the tool's own paragraph) — instead of being made shorter one chunk at a time.

L-13 · 2026-12-29 · M1-18 · scope: this-project
observed: PLAN's Check line of M1-18 says a sealed change "reaches its actor's surface at once"; ARCH item 8 says "that traveler", the one whose value moved. The worker built the Check line; review 1 graded the difference medium, "preventable by plan". No spine seals yet, so no scenario file reaches it before M1-22.
cost: none yet; one medium finding open, and a question for the PM before M1-22 is cut.
therefore: a Check line that restates a rule of ARCH in other words cites the item instead (PLAN; the consistency review before a build).

L-14 · 2026-12-29 · M1-P2 (managers 3 and 4) · scope: any-project
observed: times a manager typed into the state file ran ahead of the clock — manager 3's by about half an hour before 16:32, manager 4's by three minutes (a gate "started at 20:02" that `date`, in the script that started it, printed as 19:59).
cost: none seen; a successor who reads the file for what ran when is misled.
therefore: `.ai/agents/phase-manager.md` section 8 — every time in the state file is printed by `date` in the call that makes the change, never typed.

L-15 · 2026-12-29 · M1-19 · scope: any-project
observed: the bite PLAN names for P3 (drop `done` on the socket only) did not turn the member red: the real `do` waited for ever, and so did the runner and the gate. The manager's `--by` ran one gate member with no bound; the cycle hung for 34 minutes with the break in the working tree, and since a background call that never ends sends no notice, the manager was not resumed until the top session saw it and woke it.
cost: 34 minutes on the clock and one intervention from above; no tokens while it hung.
therefore: a check that starts real processes bounds each of them itself and reports a hang as a failure with its line (the gate; and the product's `do`, a deadline as a setting); and whoever ends its turn to wait on a background call gives every command in it a timeout (`.ai/agents/phase-manager.md`; the PM's ruling on waiting, residue C).

L-16 · 2026-12-31 · M1-P3 (M1-20, 22, 23) · scope: any-project
observed: L-11 again — each of the three Open chunks took a second counted dispatch and a second review, each time for a file of the breaker's: 1, 2 and 2 failing files of 3. No review graded a finding high (46 findings in 11 review files: 0 high, 13 medium, 33 low). Open chunks so far: 11 of 11 over three phases.
cost: 3 re-dispatches and 3 second reviews (about 200k tokens a worker); 4 managers for 5 chunks, 2 handovers
therefore: the plan — an Open chunk is two dispatches and two reviews in every estimate and in a manager's call budget; the breaker is where the highs come from, a reviewer where the mediums do

L-17 · 2026-12-31 · M1-23b, M1-23.review2 · scope: any-project
observed: a fix that let a value hold a new form (a `score` with a fraction, the PM's answer) was told at the one place that writes it; a second place that reads the value back through its kind (`surfaces/project.ts:106`) was not, and a sealed change to such a score is shown at once. The second review found it by playing a critical entry with the new form; no existing check runs red.
cost: one medium open at the phase's close, on a critical entry under a default; a fix of one line and one file still to be dispatched
therefore: a dispatch line for a fix that widens what a value may hold says: grep each place that reads it back, and play each entry of the critical list that names it once in the new form (G-06)

L-18 · 2026-12-31 · M1-20b, M1-22c, M1-23b (the manager's dispatch lines) · scope: any-project
observed: three fix lines written by a manager each carried a sentence that decided more than the manager knew: "as it is written" for a breaker's file where the fix changed what `record` writes (M1-20b: the file gained a header line); "a card and a traveler never share a row" where only a move of the contract's id could give it (M1-22c: a card's id, a medium for the PM); and, done the other way, M1-23b's line named the PM's answer in one clause and the path of its section, and came back with no finding against the line.
cost: two mediums for a second reviewer to judge, one of them the PM's before M1-26
therefore: the manager's brief, section 5 step 2 — a fix line says the outcome and the files, and for what it cannot know: "where only a move of the contract can give it, move neither and return the choice"

L-19 · 2026-12-31 · M1-21c · scope: any-project
observed: a test that held a surface open polled in real time and started two calls of one traveler side by side; it was green alone and red twice running in the merged tree's gate in series (`shown.test.ts`). A test said to bite was then seen red three times, alone and beside its files, before the second review accepted it.
cost: 1 re-dispatch, a second review, two merged-tree gates (about 20 minutes of gate)
therefore: the implementer's brief — a test that holds a surface open is told when it is connected and never polls the clock; red in series twice running on one test is not load

L-20 · 2026-12-31 · M1-P3 (M1-P3-C1, M1-21, M1-23, M1-24) · scope: this-project
observed: three timed tests go red inside a whole run and green alone (`tools/gate/member.test.ts` > "prints for C4 …", 60 s; `modules/text/subcommands/check.test.ts` > "… counted by threshold usage"; `tests/processes/no-answer.test.ts`, a bound of 20 s on a call with a deadline of 1 s). The third was never red on 4 processors (light mode); on 12 it was red in 2 of the 7 whole runs the manager and the second reviewer made on 2026-12-31 — once side by side, once in series at the phase gate — and green alone four times.
cost: one merge undone and made again (M1-P3-C1), four extra gate runs of 7 to 10 minutes, and a red phase gate at the close that its second run did not repeat
therefore: a gate — a test with a bound in seconds on a real process runs in a member of its own, or one file at a time; until then the gate in series is the reference and a timed red is run alone before it is believed

L-21 · 2026-12-31 · M1-P3 (all workers) · scope: any-project
observed: the wait on a gate was the phase's top friction: 128 calls on 24 `wait` lines, because the harness moves any shell call to the background at 180 s and a gate in series took 6 to 16 minutes; `gate wait` (M1-P3-T1) made each wait one call of 160 s and not fewer calls. Three times declined as a tool change, for the harness's limit.
cost: about 5 calls a gate, three gates a dispatch — some 15 of a worker's 100 calls
therefore: a tool — the gate's length is what to change (members that run only what a diff reaches), not the waiting; or a harness whose foreground limit is the gate's bound

L-22 · 2026-12-31 · M1-22 (review 1, medium 3) · scope: any-project
observed: "results ranked by score" passed with the ranking taken out: in the test's data the seats' order and the scores' order were one order.
cost: none yet (the code was right; the breaker's third file plays an order that is not the seats')
therefore: the testing design — a test of an order uses data whose order is not the order it was made in

L-23 · 2026-12-31 · M1-P3-T1, M1-P3-T2, M1-P3-C1 (tool changes, the manager's entries) · scope: this-project
observed: two `docs` lines came from an entry's example that had not been run before its line was committed (M1-P3-T2); a tool's example with "then" in it read as two commands and was a medium (M1-P3-T1: `gate wait` with no path can read the run before it); a by-hand check that stopped a process took the first pid `pgrep` gave and not the one the tool printed (the manager, at C1).
cost: three findings, no re-dispatch
therefore: the manager's brief, section 5 step 7 — the example of a DECISIONS line is run as one command, and its output pasted, before the line is committed


L-24 · 2027-01-01 · M1-25 (review 1, medium 4) · scope: any-project
observed: a test whose name said the cap is "each day's" held nothing of the day — no break of the code could turn it red for that clause (`modules/server/items/items.test.ts:131`); M1-25b closed it
cost: a share of one re-dispatch (M1-25b)
therefore: the reviewer's brief — for each clause of a test's name, the break that turns it red is named; `bite --breaks <file> --never-red` shows it by command

L-25 · 2027-01-01 · M1-26 (review 1, low 5) and M1-27 (review 1, low 7) · scope: any-project
observed: two branches that no test reaches — a value read from a file that no test tells from its fallback (`modules/server/dispatch/effects/strike.ts:25`), and the outcome "not applicable" of an effect's file, which no test makes (`modules/server/metrics/vitality.ts:32`); both open
cost: none yet
therefore: the testing design — a value with a fallback gets one test in which the two differ, and each outcome an effect can give is made by one test

L-26 · 2027-01-01 · M1-25 to M1-28 (six findings in four review-1 files; the reading worker of M1-29 counted them) · scope: any-project
observed: a part of a section that an entry names was left, or laid ahead, with no entry and no dispatch line saying which chunk builds it — `M1-25.review1.md` #10, `M1-26.review1.md` #3, `M1-27.review1.md` #2 and #4, `M1-28.review1.md` #4 and #8, each "preventable by plan"; one of them (`M1-27.review1.md` #2, a thing's own health, which no world lays) waits for M1-30's dispatch line
cost: 3 mediums and 3 lows in a chain of four chunks; the reader counts no re-dispatch of their own
therefore: the plan — an entry that names a section says which part of it is another chunk's; the manager's brief, section 5 step 1 — a dispatch line carries the open `left:` and `residue:` lines of the chunks its chunk needs

L-27 · 2027-01-01 · M1-29 (the closing gate) · scope: any-project
observed: the closing `gate phase M1-P4 --serial` was red once on one timed test and nothing else (`modules/text/run.test.ts`, a 5 s bound; its file alone right after: 0 red of 44 in 4.9 s) and green on the second run; M1-P3's close went the same way on another timed test; this is the third timed test of the build to redden under load
cost: one more run in series at each of two closes — about 15 minutes and six wait calls each; no dispatch
therefore: a gate — the bound of a timed test is set by the gate for the load it runs under, or a timed test runs apart from the others (as M1-P4-C1 did for `no-answer.test.ts`); the PM's (`.ai/residue.md` C, 2027-01-01)
