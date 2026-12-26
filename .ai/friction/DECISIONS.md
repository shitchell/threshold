# Friction decisions

What was done about the friction that workers reported (docs/v0/TESTING.md section 5; `project:R9`). The reports
themselves are in `.ai/friction/<phase>.md`, which only `gate friction <phase>` writes. The phase manager writes a line
here before it dispatches the worker that builds the change; that worker's Check lines are the line's "done when" and
its example.

A decision is one line: "- (id, such as M1-P1-T1) · answers: (the reports, by worker id) · built | changed | declined ·
why: (the reason) · done when: (what must be true of the tool) · example: (one command) → (what it prints)". A declined
want has no "done when" and no example.

## Decisions

None.
