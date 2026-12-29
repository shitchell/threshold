## RESULT M1-P2-T4b · implementer
status: done
branch chunk/M1-P2-T4 @ 9549730 · tree clean: yes
gate chunk: gate chunk M1-P2-T4: skipped · 0 of 5 failed · 1 skipped (exit 3)
checks: 3 of 3 hold · failing: none
left: none
deviations: the two notes at the head of `tests/acceptance/M1-P2-T4.list` were rewritten with it: the old ones said which four lines had no test, and those lines are gone. Nothing else changed: one file, 1 line added and 10 removed; the three lines that stand keep the test ids they had, and `tools/gate/member.test.ts` is whole.
residue: the list's first note names "the correction under that line" of `.ai/friction/DECISIONS.md`. That line is on `build/v0` (3b89e27) and not in this worktree: the note is true of the merged tree, and the build branch was not merged here, as the prompt says.
residue: clause (5) stands in the list as the entry has it, with "the moved tests not counted", which speaks of the withdrawn clause (1). Claude's reading: a Check line is a copy of the entry, and the correction keeps (5) whole.
residue: the skipped member is C3, `switched off in tools/gate.subjects.json` — the one skip PLAN section 2, rule 4 allows before M1-17 — so the gate's exit code is 3 and not 0.
outside: none
exception proposed: none

## EVIDENCE

### What was handed over
`git branch --show-current` → `chunk/M1-P2-T4`; `git status --porcelain` → nothing; `which threshold gate bite` → all three under the worktree's `bin/`; `git log --oneline` holds `02065e4` (the build of `--check`) and `fbb1fce` (the result file of M1-P2-T4). `git show build/v0:.ai/friction/DECISIONS.md | grep -n 'M1-P2-T4, a correction'` → its line 51, which withdraws clauses (1), (2) and (3) and the second command of the example.

### The change
One commit, `9549730`, of one file: `tests/acceptance/M1-P2-T4.list` now holds three lines — (4) with 9 test ids, (5) with 13, and the example's first command with 3 — where it held seven, four of them with no test. No test was written: the red of this fix is C5's line in the gate run of M1-P2-T4 on `02065e4`, `C5 proof  FAIL  3 of 7 lines of M1-P2-T4.list have a passing test`.

### The Check lines, on the committed tree `9549730`
- (4) and the example's first command: `gate friction M1-P2 --check < .ai/progress/chunks/M1-P2-T4.md; echo $?; git status --porcelain` → `would file M1-P2-T4 in .ai/friction/M1-P2.md · 2 lines · 0 cannot`, then `0`, then nothing.
- (4), a block the filing refuses: `echo 'all done' | gate friction M1-P2 --check; echo $?` → `no FRICTION block: no line "## FRICTION <id>" in what was piped in`, then `1`.
- (4), the usage line: `gate friction M1-P2 --check --serial < .ai/progress/chunks/M1-P2-T4.md; echo $?` → `usage: gate chunk <id> [--accept] [--serial] · gate phase <phase> [--cold <home>] [--serial] · gate member <member id> [<chunk id or phase>] · gate friction <phase> [--check] · gate test <file or folder…> [-t '<part of a test name>']`, then `2`. After the three calls `git status --porcelain` printed nothing.
- (4), "without `--check` nothing changes": not run on the real tree, where it would file; its test is under (4) in the list and ran in C2 below.
- (5): C2 and C1 below — 886 run (the 870 of the baseline and the 16 of `tools/gate/friction.check.test.ts`), 0 failed; 204 files, 0 errors.

### `gate chunk M1-P2-T4; echo $?`, on `9549730`
One call of its own, the 1-minute load 0.98 at its start. It ended inside that call and was not moved to the background.
```
C1 types  pass  204 files · 0 errors · 36.9 s
C2 unit  pass  886 run (baseline 870) · 0 failed · 1 skipped · 142.9 s
C3 scenarios  skipped-no-subject  switched off in tools/gate.subjects.json
C4 load  pass  7 of 7 accepted · 8 of 8 fixtures refused as expected · 13.4 s
C5 proof  pass  3 of 3 lines of M1-P2-T4.list have a passing test · 0.0 s
gate chunk M1-P2-T4: skipped · 0 of 5 failed · 1 skipped
3
```

### Usage and the server
`threshold usage` → `used: none`. `threshold down` → `no server is up for this home: there is nothing to stop`, exit 2: this worker started none.

## FRICTION M1-P2-T4b
used: none
raw: 0
- [wait] 1 call · tool: gate · did: `gate chunk M1-P2-T4` after a change of one acceptance list, one call in which C2 alone ran 142.9 s at a load of 0.98 · wanted: a `gate chunk` that ends well under 180 s
