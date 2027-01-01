# Gates — the operating roster

Written 2026-12-26 by Claude (the operating-files agent of the plan workflow); the owner has confirmed none of it.
Transcribed from `docs/v0/TESTING.md` section 4 and `docs/v0/PLAN.md` section 2, rule 4. From the first chunk on,
**this file is the roster in force**: a change to a gate is made here, by the PM only, with a dated line in section 6.
TESTING section 4 stays as the design record of 2026-12-26.

## 1. The roster in one page

**A chunk passes seven members (C1–C7) and a phase passes four more (P1–P4). Each member has four fields: what it
defends against, what "met" looks like, what it leaves to others, and how severe a finding outside its bar may be.
Each is seen to fail once before it is trusted. The threat in every row is a careless implementer, not an adversary.**

- `gate chunk <id>` runs C1–C5 and prints one line per member, then the aggregate. `gate friction <phase>` is C6. C7
  is a reviewer, a worker dispatched by the phase manager. `gate phase <phase> [--cold <home>]` runs P1–P3, and P4's
  check when given the cold player's home folder.
- **Exit codes**: 0 all passed · 1 something failed or nothing was asserted · 2 usage · 3 something was skipped and
  nothing failed.
- **Three states per member**: `pass`, `fail`, `skipped-<reason>`. A member whose subject is not built yet reports
  `skipped-no-subject`; section 4 names the chunk that ends each. A skipped check is never a pass.
- **Who runs what**: the worker runs `gate chunk` and keeps the output; the phase manager runs it again on the
  merged tree, and that run is the one that counts; the PM runs `gate phase` itself after each phase.
- **Schedule** (since tool change M1-P1-T4, 2026-12-27): `gate chunk` and `gate phase` run the members that do not
  read one another's output side by side, and print each member's seconds. `--serial` runs them one after another,
  as the gate was seen to bite, and is the reference: where the two differ on one tree, the verdict in series stands.
- **Bound and report** (since tool change M1-P3-T1, 2026-12-30): `gate chunk`, `gate phase` and `gate member` end a
  member that has not ended within `GATE_BOUND` seconds (900 where it is not set), with every process it started; that
  member reads `FAIL  did not end within <n> s` and the gate exits 1. The gate's first line is
  `report: <path> · pid <n> · load <n>`, and the report's last line is `exit <n>`. `gate wait <path>` prints that
  run's verdict and exits 4 while the run goes on. Name the path: a bare `gate wait` can read the run before it.

## 2. The chunk gate

| Member | Defends against | Met when | Out of scope (what covers it) | Cap outside the bar |
|---|---|---|---|---|
| **C1 types** | code, or a Game, that no longer compiles against the contract | `tsc --noEmit` under the repository's strict settings exits 0 over the workspace and `games/`; files checked > 0 | behaviour (C2, C3); whether a type could be tighter | minor |
| **C2 unit** | a pure rule that changed its answer; a test dropped to get to green | Vitest itself exits 0 (as C1 says of `tsc`), and its report shows: failed 0; run > 0; run ≥ the count in `.ai/gate-baseline.json`, which the phase manager's accepting run raises; the skipped tests are exactly those named in `.ai/gate-exceptions.md` | what a player sees (C3) | minor |
| **C3 scenarios** | behaviour broken as a player meets it | `threshold run` over every `.scn` under `tests/scenarios/` and `games/*/tests/`: failed 0; files > 0; every file has ≥ 1 assertion. The files that must fail, under `tests/fixtures/scn/`, are not in this set: only the runner's own tests run them | wording and taste (the owner's playtest) | minor |
| **C4 load** | a Game that stops loading, or one that loads when it must not | every folder under `games/` is accepted; every folder under `tests/fixtures/refused/<code>/` is refused with exactly that code; folders checked > 0 | play (C3) | minor |
| **C5 proof** | "done" with no test behind it | every line of `tests/acceptance/<chunk>.list` — the chunk's Check lines from PLAN, each followed by its test ids — names at least one test, and each ran and passed in this run; lines > 0 | whether the test is a good one, and whether the list matches the plan (C7) | medium |
| **C6 friction** | `project:R9` written down and not lived | the worker's final message ends with a FRICTION block that `gate friction` accepts, `used:` and `raw:` included (TESTING 5) | whether the report is complete | minor |
| **C7 review** | a test that cannot fail; work that passes its tests and still departs from the contract | the reviewer answers three questions and grades no finding high: (1) for each new test, the one-line change to product code that turns it red; (2) for each Check line of the plan, its test and which of the five assertable things that test asserts on; (3) each place the chunk departs from `docs/v0/threshold.d.ts` or the ARCH section it names | style, naming, other designs; anything a member above would catch on its next run | medium, logged, not fixed now |

Rules of C7, binding on every reviewer and on the phase manager:

- **Grade by when a wrong answer would surface.** No observable consequence: not a finding. On the next run of an
  existing member: at most medium. Only after later chunks have built on it: high. **Only high blocks.**
- **Success is "buildable, with medium and low findings listed"** — not "no findings". Say so to every reviewer.
- **The loop is review first, at most two rounds.** If a high finding stands after the second review, the chunk
  stops and its phase stops with it (PLAN section 5, stop 2): no re-cut, no third round. No fix is accepted that no
  reviewer saw.
- **The breaker** (Open route only) may do one thing: write up to three scenario files that try to break the chunk's
  Check lines through the player seam, and run them. A file that fails is a high finding and becomes a test. In a chunk
  cut before M1-17 has merged there is no `threshold run` yet: there its files are Vitest files that drive the text client
  in process and assert on printed lines or exit codes (PLAN section 2, rule 3).
- Which chunks get C7, and with what, is `.ai/routing.md`.

## 3. The phase gate

| Member | Defends against | Met when | Out of scope (what covers it) | Cap outside the bar |
|---|---|---|---|---|
| **P1 whole tree** | chunks that each passed and do not hold together | C1–C4 on the whole tree, every member `pass`; the only state permitted here is `pass`. For a member that has no subject yet, see `.ai/residue.md` B-1 | review of old chunks | minor |
| **P2 acceptance** | a phase or milestone called done with an outcome unproven | every line of `tests/acceptance/<phase>.list` names test ids that ran and passed; in M1-P5 also `tests/acceptance/M1.list`, the seven outcomes of ARCH section 11. A list holds testable outcomes only (PLAN prints each phase's list under the phase's heading), and the worker whose test proves a line adds its id (PLAN section 2, rule 2). A bite and the cold play are never lines of a list | outcomes of later milestones | high for a listed line; none for an unlisted one |
| **P3 real processes** | a seam that works in one process and not between two | every scenario marked `ws` passes through `threshold up`, real `threshold do` processes and a real socket, and its transcript equals the in-process one; files > 0 | load and speed | medium |
| **P4 cold play** | a text client that passes scripted tests and that a new agent cannot work out (`project:U7`) | one fresh worker, given only a server address and "run `threshold help`", plays each Game of the milestone from the hub's door to a result. The server is started from one home, and the player gets a second, empty home that holds only the server's address, so that home's usage log holds the player's calls and nothing else. The server stays up until the PM's checklist has run. Checked by facts, read from the player's home and written nowhere in it: for each Game, `inspect` shows a Room that one of that home's travelers played to a result (a live Room, or one on the dev channel's list of ended Rooms), and that home's usage log holds only `help`, `do`, `look` and `wait` | playing well; winning; wording it disliked (a friction report) | minor |

- **Walked by hand once per phase, with no exit code**: every entry of `tests/critical.md` whose chunk has landed has
  its two tests and one dated record in `.ai/bites.md`. The phase manager makes each record itself with `bite`; a
  worker's word is not the record. A record is made once, is never re-run for freshness, is never an input to a
  gate, and is remade only when its member or test is replaced.
- **Printed, not gated** (whether the number is good is a judgement): lines per command by tool; the cold player's
  calls per Game; the friction tally.

## 4. When each member starts, and its first bite

**A member with nothing to check reports `skipped-no-subject` until the chunk named here; only that chunk may
switch it on, in `tools/gate.subjects.json`.** (PLAN section 2, rule 4, which is the authority for this table.)

| Member | `skipped-no-subject` until | Bite recorded in | The bite: break this, see red, restore |
|---|---|---|---|
| C1 types | — | M1-06 | write `costs: 'gueses'` in `games/trivia/game.ts` |
| C2 unit | — | M1-06 | break `extend`'s merge; and a filter that matches no test must fail, not pass |
| C5 proof | — | M1-06 | name a test id that does not exist |
| C6 friction | — | M1-06 | pipe in a reply with no FRICTION block |
| C7 review | — | M1-06 | plant `expect(true).toBe(true)` in a scratch copy; the reviewer must grade it high under question 1 |
| P1 whole tree · P2 acceptance | — | M1-06 | P1 is the bites of C1–C4 · strike a test id from `tests/acceptance/M1-P0.list` |
| C4 load | M1-09 | M1-12 | delete `core.vitality` from `games/text-adventure`; make a refused fixture valid |
| C3 scenarios | M1-17 | M1-19 | break a fixture rule; a `.scn` with no assertion must fail. Again at M1-29: make the apple give 2 guesses |
| P3 real processes | M1-17 | M1-19 | drop the `done` message in the socket transport only: in-process green, P3 red. Made again at M1-24 (2026-12-31), once `answerDeadline` and `GATE_BOUND` were merged: red by P3's own FAIL line |
| P4 cold play | M1-33 finishes its checker; it runs only under `--cold`, in M1-34 | M1-34 | run the checker on a usage log holding an `inspect` call and an unresolved Room |

`bite` that prints `DID NOT BITE` has found a test that cannot fail. That is a finding, not a tool error.

## 5. The legal move, and what is never done

**When a member cannot honestly be met, the one legal move is an entry in `.ai/gate-exceptions.md`**: the member,
the test id, the claim, what would refute it, and the trigger that removes it (`project:R6`). A worker proposes it;
the phase manager accepts or refuses it. Lowering the C2 baseline is such an entry.

Not legal for anyone below the PM: deleting or skipping a test to get to green, loosening an assertion, narrowing
what a member looks at, editing `tools/gate.subjects.json` outside the chunk named in section 4, or reporting a
check that did not run as passed. Changing a gate is a decision, and decisions go up.

## 6. Review of this roster, and its change log

**The roster is provisional. The PM reviews it whenever a gate fires, whenever a defect gets past one, and at every
phase end. A member that twice fails to get a reachable "met" becomes a printed report instead of a gate.** A new
member arrives with all four fields and its bite, or it does not arrive. Gates for the browser come with M2
(TESTING 6).

| Date | Who | Member | Change | Why |
|---|---|---|---|---|
| 2026-12-26 | Claude (operating-files agent) | all | transcribed from TESTING 4 and PLAN 2.4 | start of the build |
| 2026-12-26 | Claude (applying the consistency review, before the build) | P2, P4, C7 | P2's lists hold testable outcomes only and workers add the test ids; P4 reads a home of the player's own and the dev channel's list of ended Rooms, and its checker is finished in M1-33; a breaker before M1-17 writes Vitest files; a high finding after round 2 stops the phase, with no re-cut | review findings F1, F3, F5, F6: each member now has a "met" that can be reached |
| 2026-12-26 | Claude (applying the second consistency review, before the build) | C3 | C3's set is named: every `.scn` under `tests/scenarios/` and `games/*/tests/`. The files that must fail, under `tests/fixtures/scn/`, are outside it and are run only by the runner's own tests | review finding F11: M1-17 keeps scenario files that must fail, so "every `.scn`, failed 0" could not be met, and narrowing a member is not legal below the PM |
| 2026-12-26 | Claude (the PM, at manager 1's handover in M1-P0) | C2 | "met" also needs Vitest itself to exit 0. The roster now says what `gate` has done since M1-02b; nothing is loosened. TESTING section 4 keeps its 2026-12-26 wording as the design record | a defect could get past the member: the first review of M1-02 found that a Vitest run that ends in an error, with no failed test in its report, read as met. M1-02b closed it in the code and left the roster to the PM (`.ai/residue.md` C) |
| 2026-12-27 | Claude (the PM, in the phase-end review of M1-P1; written by its successor before M1-P2's launch) | all — the schedule only; no member's four fields | `gate chunk` and `gate phase` run their members side by side by default and print each member's seconds (tool change M1-P1-T4). `--serial` is the gate as it was seen to bite and is the reference: where the two differ on one tree the verdict in series stands, and the test that differed is logged in `.ai/residue.md` C as depending on load. Section 1 now says so. Nothing is loosened and no "met" changes | phase end: section 1 says which run counts, and since T4 that run can be made on two schedules, which the roster did not name (`.ai/residue.md` C: PM answer 2, and the manager's document line under M1-P1-T4). Without it a red that comes from load reads as a failed gate, and a manager counts a dispatch for it |
| 2026-12-29 | Claude (the PM, in the phase-end review of M1-P2) | P3, and C3 where it plays `ws` files — a finding; no field is changed yet | Neither has a bound on a process that never ends. With `done` dropped in the socket transport only (P3's bite as PLAN names it) a one-shot `threshold do` waits for ever, and so does every `gate` call above it; P3 fails by itself only on a seam fault whose processes end (events dropped: `FAIL  2 files through real processes · 6 failed`). Ordered before any chunk of M1-P3 is cut (`.ai/residue.md` C, 2026-12-29): a deadline in the text client's one-shot calls (`M1-P3-C1`) and a bound in the gate on what a member starts, after which the member is `fail` (`M1-P3-T1`); M1-24 then makes P3's bite again and records P3's own FAIL line, and the PM writes the line that changes the roster. Until then every `gate` call is made under `timeout`. Nothing is loosened | a defect could get past the member unseen: a gate that waits for ever reports nothing, and a call left in the background sends no notice (M1-19's first bite cycle hung for 34 minutes with the break in the root's tree). Also seen in this review: the PM's side-by-side `gate phase M1-P2` went red on one C2 test under another project's load of 24 to 41 and the run in series was green — the Schedule line of section 1 decided it, as written |
| 2026-12-30 | Claude (the PM, at manager 1's handover in M1-P3; the line that the finding of 2026-12-29 ordered) | all — a bound on every member; P3 and C3 are the ones the finding named | "Met" also needs the member to end. One that has not ended within `GATE_BOUND` seconds (900 a member where it is not set — the PM's pick of 2026-12-29, twice the slowest member seen) is ended with every process that carries its mark and is `fail`: `<member>  FAIL  did not end within <n> s`, and the gate exits 1 (tool change M1-P3-T1, 16527b1; seen by the manager on C2 at a bound of 4 s and on P3 at 10 s, no server left). The text client's one-shot calls give up after `answerDeadline` (30 s) with one line and exit code 2 (M1-P3-C1, f7a80c0), so P3's bite as PLAN names it can be red by itself. The gate writes its report to a file named on its first line (`report: <path> · pid <n> · load <n>`; last line `exit <n>`), and `gate wait <path>` reads a run's verdict, exit 4 while it runs. Section 1 now says so. No "met" is loosened; `timeout` around a `gate` call is no longer owed. Still owed: M1-24 makes P3's bite again and records P3's own FAIL line; section 4's row stands until then | a defect got past the member unseen (the finding of 2026-12-29: M1-19's first P3 bite cycle hung for 34 minutes), and its two fixes are merged. Left as found, in `.ai/residue.md` C: a gate that is ended from outside ends nothing its members started and writes no `exit` line; a bare `gate wait` can give the verdict of the run before it (review 1 of T1, medium), so the path is named |
| 2026-12-31 | Claude (the PM, at M1-P3's proof; it closes the finding of 2026-12-29) | P3 — its bite, seen again; no field changes | P3's bite as PLAN names it (the `done` message dropped in the socket transport only) was made again by M1-24 at the root: in one process green (`gate test tests/scenarios.test.ts`, exit 0) and P3 red by its own line, `P3 real processes  FAIL  0 files through real processes · 13 failed · 417.4 s`, where at M1-19 the same break hung the gate (`.ai/bites.md`, the record of 2026-12-31). Section 4's row says so. With `answerDeadline` (30 s) and `GATE_BOUND` (900 s) merged, the finding of 2026-12-29 is closed. Nothing is loosened | the phase end, and a member is seen to fail by itself before it is trusted (section 1). Open from this phase, ordered as M1-P4's first chunk (`.ai/residue.md` C, 2026-12-31): `tests/processes/no-answer.test.ts` was red in 2 of 7 whole runs on 12 processors and green alone, so C2's "met" is not reliably reached there until the test is changed; the PM's own `gate phase M1-P3` as written was green |
| 2027-01-01 | Claude (the PM, at M1-P4's proof; the phase-end review) | C2, inside P1 — a finding; no field is changed | `gate phase M1-P4` as written, side by side, was red at the root on two timed tests of C2 (`modules/text/run.test.ts`, `tests/break/M1-14.what-was-undone.test.ts`; 2 red of 1654), each green alone at once; the run in series right after was green, and by section 1 its verdict stood. | It is the third close running that needed a second whole run, and four files now hold a test that the machine's load turns red: C2's "met" is reached in series, and side by side about one run in two. The answer is in those tests and not in the roster: `M1-P5-C2` (`.ai/residue.md` C, the PM's line of 2027-01-01) makes them independent of what runs beside them. If a timed test is red side by side after that chunk is merged, the PM makes `--serial` the schedule of `gate phase` by a line here. |
| 2027-01-01 | Claude (the PM, PM answer 2 of M1-P5) | all — the bound the build runs its gates with; no field changes, and section 1's 900 stays the tool's number where `GATE_BOUND` is not set | Every gate of the build runs with `GATE_BOUND=1400` through milestone 1, with its temporary files on the home disk (`TMPDIR=$HOME/.cache/threshold-build/tmp`), in series where the load is over 3 at its start. | The gate fired twice with no verdict (`C2 unit FAIL did not end within 900 s`, both accept runs of M1-P5-C3; `/tmp` at its user quota, another project's tests beside it). C2's clean run has grown to 526 s in series and 710 to 721 s side by side with its files on disk, so 900 sat a quarter over a clean run. The bound finds a member that hangs and asserts nothing; 1400 is about twice the clean run and inside the 1500 s of the PM's line of 2026-12-29 (`.ai/residue.md` C). |
| 2027-01-01 | Claude (the PM, at manager 3's handover in M1-P5; from the manager's line on M1-P5-T1's review) | C3 and P3 — the order in which their failures are printed; no field changes | Since tool change M1-P5-T1, `scenarios()` of `tools/gate/scenarios.ts` gives the first `FAIL` line of each file before the further lines of any (three a member, as before). | A merged tool change moved what two members print, so the roster says it: no state, no "met" and no set of failures moves, and one test holds the order (the manager's words; the PM has not read the code). |
