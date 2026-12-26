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

