## RESULT M1-P5-C2b · implementer
status: done
branch chunk/M1-P5-C2 @ 0bd5026 (the commit every check below ran on; this file is the commit after it) · tree clean: yes
gate chunk: gate chunk M1-P5-C2: pass · 0 of 5 failed · 0 skipped · load 2.4 (exit 0)
checks: 3 of 3 hold — the break the review names is red again under `bite`; the file is green three times running under my stall at the bound; `gate chunk M1-P5-C2` exit 0 · failing: none
left: none of this dispatch. Part four of the entry is the manager's; the two lows of review 1 are logged and not owed, and I did nothing for them
deviations:
- my stall at the bound stalls one asking, not each gate of the file: the first gate the file asks for under the bound of 3 s with the subject that never ends is stopped for 6 s from one second before its bound, and a gate asked for after it is left alone. Dispatch 1's stall stopped each gate once; a stall of that kind stops the gate that is asked again too, and the test is then red — seen with all three askings stalled, `expected 8.2 to be less than 6`. It is the review's sentence from its other side: a stall that is late every time is, to the test, a break
- the `≥ 30` and `< 60` that dispatch 1 put into this test, read from the `serves` gate under the bound of 30 s, are out again, and so is the comment on `wide` that argued for them: the test holds the bound of 3 s alone, as it did when it was cut, and its diff against build/v0 is the asking-again. That is my reading of "is not given a wider bound" and of rule 1 of the brief (no trace of an abandoned path). Nothing that dispatch 1's test held is let go: both of its bites on the timer still turn this test red (below)
residue:
- three askings is my number; no document gives one. A member that ends in time is asked once, so the file costs what it did; each asking more costs about 4.5 s where a stall made the one before it late, and about 8.5 s under the break of the review (the file: 68.6 s against 50 s). The manager's or the PM's to change: it is the constant `askings` of the file
- a bound is still a bound: a machine that holds the gate as its bound falls three askings running — three times inside about 20 s — turns the test red. What turned it red in the recorded gates of 2026-12-31 and 2027-01-01 was never made again (dispatch 1's fourth residue line), so nobody has seen whether it lasts that long
- `took` reads the seconds only from a line of the bound of 3 s (`C3 scenarios  FAIL  did not end within 3 s · <n> s`): a gate asked again that printed any other line gives no number and the test is red. The exit code of a gate asked again is read by no test; the first asking's is, by the test above this one
outside: none — `tools/gate/bound.test.ts`, one of the five files the entry names
exception proposed: none

## EVIDENCE

**What changed.** `tools/gate/bound.test.ts` alone, one commit, 0bd5026 (`git diff f8b745b 0bd5026 --stat -- tools/gate/bound.test.ts` → `1 file changed, 21 insertions(+), 7 deletions(-)`). The test "has ended the member inside twice the bound, by the seconds of its line" holds the seconds of the gate's line under the bound of 3 s from both sides again, `≥ 3` and `< 6`. Where the seconds are 6 or more, the same member is asked for again over the same tree, one gate at a time, three askings in all at most (`askings`), and what is held, from both sides, is the seconds of the last asking. An ending that comes early is not asked again: a machine that holds the gate can only add to the seconds of its line. The test's id is unchanged, so `tests/acceptance/M1-P5-C2.list` and line (3) of `tests/acceptance/M1-P3-T1.list` name it as before, and neither list is touched.

**The stall at the bound.** A script in my scratch folder, not in the tree: `stall.py <bound> <stop> <askings> -- <command>`. Beside the command it looks five times a second for the gates of this worktree (command line holds `wt/M1-P5-C2/tools/gate.ts`) whose environment holds `GATE_BOUND=3` and `SUBJECT=hangs`; the processes that share one `PIDS=<file>` are one asking. The first `<askings>` askings, in the order they are seen, are stalled once each: from 2 s after the asking's subject wrote its pids (the file's time) — one second before the bound — its gate's processes get SIGSTOP, and 6 s later SIGCONT. It prints a line for each stall and, at the end, how many askings it saw. The load named for this test is `stall.py 3 6 1`: the first asking is stalled. It reaches no gate at the repository root and none under a bound of 30 s.

**Red first** (before the commit; `gate test tools/gate/bound.test.ts -t 'inside twice the bound'` under the stall).
- `askings = 1`, which is the upper side put back and nothing else — the test as it was cut — under `stall.py 3 6 1` → `stall: asking 1 · 2 processes · stopped 2.1 s after its subject wrote its pids, for 6 s` · `red: tools/gate/bound.test.ts > the bound of a member > gate member, where the subject starts a process that never ends > has ended the member inside twice the bound, by the seconds of its line · expected 8.2 to be less than 6` · `1 red of 1 run · 10.4 s`
- `askings = 3`, the first asking stalled (`stall.py 3 6 1`) → `0 red of 1 run · 13.8 s` · `stall: 2 askings seen · 1 stalled`
- `askings = 3`, the first two stalled (`stall.py 3 6 2`) → `0 red of 1 run · 22.3 s` · `stall: 3 askings seen · 2 stalled`
- `askings = 3`, all three stalled (`stall.py 3 6 3`) → `red: … > has ended the member inside twice the bound, by the seconds of its line · expected 8.2 to be less than 6` · `1 red of 1 run · 27.4 s` · `stall: 3 askings seen · 3 stalled` — the first `deviations:` line

**Green three times running under the stall, at 0bd5026, tree clean.** `for i in 1 2 3; do stall.py 3 6 1 -- gate test tools/gate/bound.test.ts | tail -n 1; done`, the whole file, one run after another, load 4.3, 3.9 and 4.3 at the start of each:
- `0 red of 14 run · 51.0 s` · `0 red of 14 run · 50.7 s` · `0 red of 14 run · 50.0 s`
- in each run: `stall: asking 1 · 2 processes · stopped 2.1 s after its subject wrote its pids, for 6 s` (2.2 s in the first) and `stall: 2 askings seen · 1 stalled` — the first asking was late, the member was asked for once more, and that ending was in time

**The break the review names is red again, at 0bd5026.** `bite --in tools/gate/bound.ts --replace 'setTimeout(resume, 50)' 'setTimeout(resume, 5000)' --by 'gate test tools/gate/bound.test.ts'` →
```
red: gate test tools/gate/bound.test.ts · exit 1
  red: tools/gate/bound.test.ts > the bound of a member > gate member, where the subject starts a process that never ends > has ended the member inside twice the bound, by the seconds of its line · expected 8 to be less than 6
  1 red of 14 run · 68.6 s
1 red of 1 run · made in a copy · nothing recorded
```
The break is late at each of the three askings, and the red is the one the test gave when it was cut (the review: `expected 8.1 to be less than 6`).

**The timer is still held from both sides, at 0bd5026** — dispatch 1's two bites, in one copy: `bite --breaks <file> -t 'inside twice the bound' -- tools/gate/bound.test.ts` →
```
break 1: tools/gate/bound.ts · seconds * 1000); → seconds * 2000);
red: tools/gate/bound.test.ts > the bound of a member > gate member, where the subject starts a process that never ends > has ended the member inside twice the bound, by the seconds of its line
1 red of 1 run
break 2: tools/gate/bound.ts · seconds * 1000); → seconds * 500);
red: tools/gate/bound.test.ts > the bound of a member > gate member, where the subject starts a process that never ends > has ended the member inside twice the bound, by the seconds of its line
1 red of 1 run
2 breaks · 2 turned something red · 0 tests never red · made in a copy · nothing recorded
```

**`gate chunk M1-P5-C2; echo $?`, at 0bd5026, tree clean, 15:39:06 to 15:49:19, load 2.8 at the start.**
```
C1 types  pass  419 files · 0 errors · 73.6 s
C2 unit  pass  1654 run (baseline 1654) · 0 failed · 0 skipped · 612.5 s
C3 scenarios  pass  112 files · 0 failed · 0 skipped · 432.3 s
C4 load  pass  7 of 7 accepted · 9 of 9 fixtures refused as expected · 19.6 s
C5 proof  pass  3 of 3 lines of M1-P5-C2.list have a passing test · 0.0 s
gate chunk M1-P5-C2: pass · 0 of 5 failed · 0 skipped · load 2.4
0
```

`threshold usage` → `used: none`. `threshold down` → `no server is up for this home: there is nothing to stop`. Processes of this worktree left: 0.

## FRICTION M1-P5-C2b
used: none
raw: 0
- [setup] 1 call · tool: gate · did: wrote a stall script again, the third worker of this chunk to write one: it finds the gates a test file starts by their environment and stops those of one asking as their bound falls · wanted: `gate test <file> --stalled <run>/<stop>`, a load the tree owns (dispatch 1's line and the reviewer's), and for a gate that a test starts, a form of it that stops the first n such gates at their bound
- [wait] 4 calls · tool: gate · did: `gate chunk` started in the background, then `GATE_WAIT=150 gate wait <report>` four times; one call that held three waits was moved to the background by the harness after 180 s · wanted: one call that holds until a report ends (dispatch 1's line and the reviewer's)
