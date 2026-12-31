## RESULT M1-P4-T3b · implementer
status: done
branch chunk/M1-P4-T3 @ 0901ed1 (the work; every run below was made on it, and this file is the one commit after it) · tree clean: yes
gate chunk: gate chunk M1-P4-T3: pass · 0 of 5 failed · 0 skipped · load 2.8 (exit 0)
checks: 2 of 2 hold (six whole runs of `gate member C2`, each green; `gate chunk M1-P4-T3` exit 0, twice of twice) — and the entry's five clauses and its example stand as dispatch 1 built them: C5 reads `6 of 6 lines of M1-P4-T3.list have a passing test` · failing: none
left: none
deviations:
- no test was red first: this dispatch changes no behaviour of `gate`. `tools/gate/tree.ts` and every file of the tool are as they were at f229622. Eighteen tests were moved as they were written, by a script that cut them by line, so none was retyped; what holds that none was lost is the count — `1439 run` in each of the eight runs below, as at f229622 — and the two tests of clause (4), seen red again by `bite` where they now stand
- two `gate chunk` runs were made on the committed tree and not one: both reds at f229622 were in `gate chunk`, where C2 runs beside C3, so that is the like-for-like. Both are green; the first is the reported one
- what the moved tests and the tests that stayed both read — `reported`, `linesOf`, `reportOf`, `written`, `waitIn`, `first` — is in `tools/gate/scratch.ts` once, taken out of `report.test.ts` and `member.test.ts` as it was: no new code
- two lists name the moved tests where they are: `M1-P4-T3.list` (22 ids) and `M1-P3-T1.list` (2 ids); `gate member C5 M1-P3-T1` reads `8 of 8 lines`
residue:
- the choice the prompt left: the files in the part of C2 that runs apart, and not fewer or lighter starts. The eighteen tests this chunk added that start `gate` as a process are in one new file, `tests/processes/gate.test.ts`, which a gate runs one file at a time after every other test file. Why (mine): each of those calls is what an assertion of a clause reads, so fewer calls is fewer assertions; and the same calls made one after another leave all their processor-seconds beside the other files. Moving them takes all of it away and changes no test
- what this chunk's tests added beside every other test file, measured at f229622 in one run of C2's first part as C2 makes it (Vitest's JSON report, the load sampled each second; that run was green, 89 files, 169 s): 16 calls that start `gate` and 10 of `gate wait` — by my reading of them 12 more Vitest runs and 2 of `tsc` — in 18 tests that took 100 s of the three files' test time (`report.test.ts` 58 s of its 127, `member.test.ts` 16 s of 137, `processes.test.ts` 26 s of 81), all between second 45 and second 124, while the one-minute load stood at 60 to 70
- that this is what made the two reds is not established, and is my guess: I saw neither red. In my run the two tests that had been red began at second 4 (`modules/text/run.test.ts`, 2.2 s) and second 21 (`tests/break/M1-14…`, 2.8 s), before the eighteen and beside test files that stood before this chunk. Where a file runs is Vitest's order — as I know its sequencer, not read here: from its cache of earlier runs (`node_modules/.vite/vitest/results.json`), failed first and then longest, and by size where it has none — so it differs from run to run. By size `report.test.ts` went from place 12 of 89 (14 kB) to place 5 (24 kB) with this chunk, and is at place 14 (13 kB) now
- what is left beside the other test files, and is not this chunk's: the load of C2's first part is nearly what it was — up to 65.6 in the first three minutes of run 1 after the move, 70.6 before — and the test files of `tools/gate` and `tools/bite` that stood before this chunk make it (one sample: 183 Vitest processes, 44 of `tools/gate.ts`, 13 of `tsc`, all of this worktree). In the green run at f229622, tests of other chunks took 4.0 s and 3.6 s (`tests/support/home.test.ts`; I did not read their bound), 3.1 s (`modules/server/surfaces/surfaces.test.ts`), 2.8 s and 2.2 s (the two above): a test Vitest holds to 5 s has about two to one there on a machine that does nothing else. No guardrail or residue line names it
- what the runs show: 6 green of 6 of `gate member C2` and 2 green of 2 of `gate chunk` on 0901ed1, where `gate chunk` was 1 green of 3 at f229622. `gate member C2` alone was never run whole at f229622, so the six do not show that a red was there to take away
- the cost: the eighteen run after the rest, one file at a time. C2 took 444 to 479 s alone, and 510.9 and 506.6 s in `gate chunk`, where it took 496.2 and 503.0 s at f229622
- `tools/gate/tree.ts` says of `tests/processes` that its files "start real processes and hold each to a time in seconds", and the describe of `tools/gate/processes.test.ts` says the same; the new file is there for the other half of that reason — the processes it starts take the time from other files. Neither is reworded: the tool is as it was
- C1 reads no file under `tests/` (residue C, 2026-12-26 and 2026-12-27), so it does not type-check the new file: `tsc` over it and the test files of `tools/gate`, with a tsconfig of my own that adds `noUnusedLocals`, gave one line, of a file as it stood before this chunk and not changed here — `tools/gate/processes.test.ts(1,1): 'join' is declared but its value is never read`
- no setting was added (rule 11): how the build is run
outside: none
exception proposed: none

## EVIDENCE

Premises (worker.md section 3): `git branch --show-current` printed `chunk/M1-P4-T3`; `git status --porcelain` printed nothing; HEAD was f229622; `which threshold gate bite` gave three paths inside the worktree.

**What was measured before anything was changed** — f229622, nothing else of mine running, load 1.1 at the start:
`node_modules/.bin/vitest run --root <the worktree> --reporter=json --outputFile <scratch>/beside1.json --exclude 'tests/processes/**'`, in a home of its own → exit 0, 89 files, 169 s from its first test file to its last. Beside it a loop wrote `/proc/loadavg` and three `pgrep -fc` counts each second (94 samples; under the load a sample took 2 to 4 s).
- the load: 0.4 at second 0, 16 at second 11, 70.6 at second 34 (206 runnable; 183 processes named `vitest`, 44 of `tools/gate.ts`, 13 of `tsc`), 60 to 69 until second 111, 48.7 at second 137. `ps` at that time showed only processes of this worktree
- the files over 20 s, from the report (first test to last, so without `beforeAll`): `tools/gate/report.test.ts` 1→127, `tools/gate/member.test.ts` 1→137, `modules/text/run.test.ts` 4→41, `tools/gate/bound.test.ts` 15→101, `modules/threshold/proof.test.ts` 38→86, `tools/gate/processes.test.ts` 52→133, `tests/support/home.test.ts` 76→105, `tests/repository.test.ts` 126→148, `tools/bite/copy.test.ts` 132→169
- the eighteen tests, by the second each began and its seconds: `report.test.ts` — the five of "the report of gate member and gate test" 45 · 25.4 (the first pays for the eight calls); the three of "over a run of gate member or of gate test" 70 · 15.6 and 86 · 3.9; the five of "names …" 102 to 114 · 2.8, 4.2, 1.9, 2.3, 1.8. `member.test.ts` — the three of "a red test, in the lines of C2 and of gate test" 96 · 15.8. `processes.test.ts` — the two of "… ends in an error after its tests passed" 98 · 16.7 and 115 · 9.3. Together 99.7 s
- tests outside `tools/` over 1.5 s that carry no bound I know of: `tests/support/home.test.ts` 4.0 and 3.6 s, `modules/server/surfaces/surfaces.test.ts` > "no session ever holds two primaries …" 3.1 s, `tests/break/M1-14.first-come-first-served.test.ts` > "points given to somebody else …" 2.8 s, `modules/text/run.test.ts` > "a file whose assertions hold …" 2.2 s

**The move** (commit 0901ed1; `git diff --stat f229622..0901ed1`: 7 files, 297 lines added and 267 taken out, of which the new file is 239 and the two lists 24 each way):
- from `tools/gate/report.test.ts` (412 lines → 235): "the report of gate member and gate test" (5 tests), "gate wait > over a run of gate member or of gate test" (3), and the `it.each` "names …" of "gate wait > over a report with no exit line, whose pid is alive" (5), with what only they read (`heldCall`, `heldAlone`, `alone`, the two spec files)
- from `tools/gate/member.test.ts`: "gate member > a red test, in the lines of C2 and of gate test" (3), with `spoken`
- from `tools/gate/processes.test.ts`: the `it.each` "fail the run where … ends in an error after its tests passed" (2)
- each keeps its describes and its title, so an id changes in its file part alone
- before the commit: `gate test tests/processes/gate.test.ts tools/gate/report.test.ts tools/gate/member.test.ts tools/gate/processes.test.ts` → `0 red of 83 run · 39.7 s`, exit 0 (83 is what the three files held at f229622: 34, 44 and 5)

**Shown to bite where they now stand, on the committed tree** (clause 4):
- `bite --in tools/gate/tree.ts --replace 'exit: beside.exit === 0 ? alone.exit : beside.exit' 'exit: beside.exit' -t 'ends in an error after its tests passed' -- tests/processes/gate.test.ts` → `red: tests/processes/gate.test.ts > … > fail the run where the run over tests/processes, the second of the two ends in an error after its tests passed: …` · `1 red of 2 run · made in a copy · nothing recorded`
- the same with `'exit: alone.exit'` → `red: … > fail the run where the run over every other test file, the first of the two ends in an error after its tests passed: …` · `1 red of 2 run · made in a copy · nothing recorded`
(I read both through `| tail`, so I did not see `bite`'s own exit code.)

**Six whole runs of `gate member C2`, on the committed tree** (HEAD 0901ed1, `git status --porcelain` empty at each start), one after another and never two at once, each started in a session of its own and read with `gate wait <the path on its first line>`:
```
run 1 · 13:52:57 · load 6.1 · C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 478.7 s · exit 0
run 2 · 14:01:04 · load 2.2 · C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 479.3 s · exit 0
run 3 · 14:09:04 · load 3.0 · C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 463.5 s · exit 0
run 4 · 14:16:48 · load 3.5 · C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 464.0 s · exit 0
run 5 · 14:24:32 · load 2.8 · C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 463.1 s · exit 0
run 6 · 14:32:16 · load 3.9 · C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 443.8 s · exit 0
```
(the time and the load are those of the first line each printed; the rest is the member's line and the `exit` line of its report.) The load beside run 1, sampled each second: up to 64.2 in seconds 0 to 45, 65.6 in 45 to 90, 61.0 in 90 to 135, 44.1 in 135 to 180, 28.2 in 180 to 300, and 5.9 from second 300 on, where the files of `tests/processes` run one at a time. Before the move, in the same windows of my run at f229622: 70.6, 68.7, 68.5, 48.7.

**`gate chunk M1-P4-T3`, the reported run** — on the committed tree, started at 14:39:47 and read with `gate wait <path>`, exit 0:
```
report: /tmp/tmp.KDyMLj35ZC/gate/chunk-M1-P4-T3.3009709.txt · pid 3009709 · load 2.4
ended: C4 load  pass  7 of 7 accepted · 8 of 8 fixtures refused as expected · 16.1 s
ended: C1 types  pass  341 files · 0 errors · 68.1 s
ended: C3 scenarios  pass  65 files · 0 failed · 0 skipped · 335.0 s
ended: C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 510.9 s
ended: C5 proof  pass  6 of 6 lines of M1-P4-T3.list have a passing test · 0.0 s
C1 types  pass  341 files · 0 errors · 68.1 s
C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 510.9 s
C3 scenarios  pass  65 files · 0 failed · 0 skipped · 335.0 s
C4 load  pass  7 of 7 accepted · 8 of 8 fixtures refused as expected · 16.1 s
C5 proof  pass  6 of 6 lines of M1-P4-T3.list have a passing test · 0.0 s
gate chunk M1-P4-T3: pass · 0 of 5 failed · 0 skipped · load 2.8
exit 0
```
While it ran: `still running · 201 s · ended C4 C1 · running C2 C3`, `still running · 364 s · ended C4 C1 C3 · running C2`, each exit 4.

**The second run of it**, on the same tree, started at 14:48:34 (report `chunk-M1-P4-T3.3195128.txt`, begun at `load 2.3`), exit 0:
```
C1 types  pass  341 files · 0 errors · 59.4 s
C2 unit  pass  1439 run (baseline 1420) · 0 failed · 1 skipped · 506.6 s
C3 scenarios  pass  65 files · 0 failed · 0 skipped · 326.2 s
C4 load  pass  7 of 7 accepted · 8 of 8 fixtures refused as expected · 13.1 s
C5 proof  pass  6 of 6 lines of M1-P4-T3.list have a passing test · 0.0 s
gate chunk M1-P4-T3: pass · 0 of 5 failed · 0 skipped · load 2.8
exit 0
```

**The older list whose ids moved**: `gate member C5 M1-P3-T1` → `C5 proof  pass  8 of 8 lines of M1-P3-T1.list have a passing test · 6 test files run · 65.2 s`, exit 0.

`threshold usage` → `used: none`. `threshold down` → `no server is up for this home: there is nothing to stop` (exit 2): no server was started.

## FRICTION M1-P4-T3b
used: none
raw: 7
- [wait] 25 calls · tool: gate · did: six runs of `gate member C2` and two of `gate chunk`, one after another, through a script of mine that waits on the run that is going on with `gate wait <path>` and starts the next when it has ended — a call of mine is moved to the background at 180 s, so 150 s of waiting a call · wanted: `gate member C2 --times 6`: the runs one after another under one report, a line for each as it ends, which one `gate wait <path>` reads
- [debug] 6 calls · tool: none · did: Vitest started by hand as C2 starts its first run, with `--reporter=json`, a loop that wrote `/proc/loadavg` beside it, and two scripts of mine over the report — when each file ran, the seconds of each test, which tests outside `tools/` took over 1.5 s · wanted: `gate member C2 --slow`: under C2's line the longest files with the second each began, and each test that took more than half its bound with its seconds — "which test is near its bound, and beside what" without a report of my own
- [assert] 1 call · tool: none · did: `tsc` with a tsconfig of my own over the new file under `tests/processes`, which C1 does not read · wanted: C1 to type-check `tests/` (residue C names it twice)
