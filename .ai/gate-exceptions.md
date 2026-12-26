# Gate exceptions

The one legal move when a gate member cannot honestly be met (`.ai/gates.md` section 5; `project:R6`). A worker
proposes an entry in its result; the phase manager accepts it by writing it here, or refuses it.

An entry is one line with five parts, in this order and with these words, because `gate` reads the first two:
"- member: C2 · test: (the test id) · claim: (what is claimed) · refuted by: (what would show the claim wrong) ·
removed when: (the trigger: a chunk id, or an event)". A test id is `<file> > <each describe> > <test>`, as `gate`
prints it.

What `gate` does with an entry: C2 passes only if the tests that were skipped are exactly the tests that the entries
of member C2 name. A skipped test with no entry fails C2, and so does an entry whose test ran or is gone.
An entry for any other member is a record for the phase manager and changes no result. Lowering the count in
`.ai/gate-baseline.json` is such a record: `gate chunk <id> --accept` only raises it, so after the entry is accepted
the phase manager edits the number by hand.

## Entries

None.
