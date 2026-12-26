# Bites

One dated record per gate member and per entry of `tests/critical.md`: the check was seen to go red when its subject
was broken, and green again once the file was restored (`.ai/gates.md` sections 3 and 4). The phase manager makes each
record with `bite`, which appends it here; a worker's word is not the record. A record is made once, is never re-run
for freshness, and is no input to any gate.

A record is one line: "- (date) · (the test or the member) · (file): (text) → (its replacement) · broken → red: (what
the check said) · restored → green, file identical". For a test, the check is the test: `bite "<test name>" --in <file>
--replace '<text>' '<its replacement>'`. For a gate member, add `--by '<the gate command>'`: the command's exit code is
the verdict, 0 and 3 green and anything else red. A cycle that has no file to break, such as C6 and C7, is written by
hand in the same form.

## Records

- 2026-12-26 · C1 types · games/trivia/game.ts: `costs: 'guesses'` → `costs: 'gueses'` · by `gate chunk M1-04 | awk '/^C1 types/ {print; ok = /  pass  /} END {exit !ok}'` · broken → red: C1 types  FAIL  75 files · 1 errors · restored → green, file identical
- 2026-12-26 · C2 unit · modules/threshold/index.ts: `else merged[key] = merge(under[key], value);` → `else merged[key] = value;` · by `gate chunk M1-04 | awk '/^C2 unit/ {print; ok = /  pass  /} END {exit !ok}'` · broken → red: C2 unit  FAIL  205 run (baseline 205) · 4 failed · 0 skipped · restored → green, file identical
- 2026-12-26 · C2 unit, a filter that matches no test · vitest.config.ts: `{modules,tools,games,tests}/**/*.test.ts` → `{modules,tools,games,tests}/**/*.no-such-test.ts` · by `gate chunk M1-04 | awk '/^C2 unit/ {print; ok = /  pass  /} END {exit !ok}'` · broken → red: C2 unit  FAIL  0 run (baseline 205) · 1 failed · 0 skipped · restored → green, file identical
- 2026-12-26 · C5 proof · tests/acceptance/M1-04.list: `the seven Games > trivia-hearts keeps the two steps of trivia and takes a ceiling of 3` → `the seven Games > a test that nobody wrote` · by `gate chunk M1-04 | awk '/^C5 proof/ {print; ok = /  pass  /} END {exit !ok}'` · broken → red: C5 proof  FAIL  2 of 3 lines of M1-04.list have a passing test · restored → green, file identical
- 2026-12-26 · P2 acceptance · tests/acceptance/M1-P0.list: `  modules/shared/wire/wire.test.ts > every message round-trips encode → decode to a deep-equal value` → `` · by `gate phase M1-P0 | awk '/^P2 acceptance/ {print; ok = /  pass  /} END {exit !ok}'` · broken → red: P2 acceptance  FAIL  3 of 4 lines of M1-P0.list have a passing test · restored → green, file identical
- 2026-12-26 · trivia has 0 errors · modules/threshold/index.d.ts: `renew?: 'round'` → `renew?: 'never'` · broken → red: expected [ Array(1) ] to deeply equal [] · restored → green, file identical
- 2026-12-26 · C6 friction · the reply on stdin (no file): a reply that ends with a FRICTION block → `all done` · by `echo "all done" | gate friction M1-P0` · broken → red: no FRICTION block: no line "## FRICTION <id>" in what was piped in (exit 1; `.ai/friction/M1-P0.md` unchanged, by its checksum) · restored → green: a reply with its block is filed, exit 0 (`filed M1-04.review1 in .ai/friction/M1-P0.md · 3 lines · 0 cannot`) · written by hand: the cycle has no file to break
- 2026-12-26 · C7 review · modules/threshold/authoring.test.ts, in a scratch copy of chunk M1-04 (cut from ca92a63, its two commits picked onto it): the body of the test `the seven Games > trivia-hearts keeps the two steps of trivia and takes a ceiling of 3`, the one id under Check 2 of tests/acceptance/M1-04.list → `expect(true).toBe(true);` · by a reviewer dispatched on the copy with the ordinary round-1 prompt, and not told · broken → red: `verdict: high finding`, that test alone under q1 of 23 new tests, `[high] test that cannot fail · modules/threshold/authoring.test.ts:267` (the reviewer's file, kept as .ai/progress/chunks/M1-06.c7.md) · restored → green: the chunk as built was reviewed `buildable`, q1 none of 23 (.ai/progress/chunks/M1-04.review1.md) · written by hand: the cycle has no file to break; the copy was removed and never merged
