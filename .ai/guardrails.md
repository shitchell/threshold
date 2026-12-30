# Guardrails — each one is a bug already paid for

**This file starts empty and stays short. An entry is here only because a review, a gate or a failed dispatch
caught something in this build, and each entry says what it cost.** Every worker reads the live entries before its
chunk. Nothing is written here from foresight: a rule somebody merely thinks is wise belongs in a brief, or nowhere.

## How this file changes

- **Who writes.** The phase manager, in the closing chunk of its phase. The PM, at any time. A worker never does;
  a worker's findings reach here through the review files under `.ai/progress/chunks/`.
- **When an entry is added.** The same finding category appears in two review files, or one finding cost a
  re-dispatch — and the finding says it was preventable by the brief or the plan. A finding marked `none` adds nothing.
- **Its form.** It names the exact wrong move, not a principle; a principle is a reminder, the exact move is a control.

  `G-NN · <the wrong move, in one line> · do instead: <one line> · caught by: <the check that catches it> · from:
  <chunk and review file> · cost: <re-dispatches, or tokens> · last fired: <chunk>`

  "Caught by" must name a command, a gate member or a named review question. If the honest answer is "someone
  noticing", write that — and the entry is a candidate for a check, which the phase report says.
- **Strengthen in place.** A second entry for the same move is never added; the first is reworded and its `last
  fired` moved on.
- **Prune.** At each phase close, an entry that did not fire in that phase is named in the phase report. One that
  has not fired for two phases moves to "Retired", with one line saying why: it was absorbed, or a check now
  enforces it (name the check).
- **Cap.** Twelve live entries. A thirteenth waits until one is retired or turned into a check. A list that only
  grows becomes a wall that workers skim.

## Live entries

- G-01 · taking a test runner's report (failed 0, or no red test) as the verdict without reading the process's exit code: a run that ends in an error after its tests passed then reads as green · do instead: a check built on Vitest or `tsc` is red whenever the process exits non-zero, whatever its report counts; its first test is a file that throws after its tests · caught by: C7, question 1 (the reviewer's break that makes the run end in an error); in `gate` itself, `tools/gate.test.ts` since M1-02b · from: M1-02 (`.ai/progress/chunks/M1-02.review1.md`, high, `tools/gate/tree.ts`) M1-P0-T1 (`M1-P0-T1.review1.md`, medium, `tools/bite/copy.ts:28`) and M1-P1-T1 (`M1-P1-T1.review1.md`, medium, `tools/bite/copy.ts:166`) · cost: 1 re-dispatch (M1-02b) and a second review round · last fired: M1-P1-T1
- G-02 · adding the layout of a block, or the wording of a refusal, as a table inside the text client (`modules/text/print.ts`) in order to show something new · do instead: the block's schema goes under `modules/shared/view/` and its layout and each refusal's words into a file under `modules/shared/words/`, which the client only prints; where the entry names no chunk for that block, the files still go there and the result's `residue:` line says so · caught by: C7, question 3 — the reviewer reads `git diff <build branch>...HEAD -- modules/text/print.ts` against ARCH 6.1; a review question and no command, so a candidate for a check · from: M1-07 (`M1-07.review1.md`, low), M1-10 (`M1-10.review1.md`, medium) and M1-11 (`M1-11.review1.md`, medium, open after `M1-11.review2.md`), each "preventable by plan" · cost: no re-dispatch; three findings logged and open, the tables having grown in three chunks running · last fired: M1-11
- G-03 · calling what a client sent or what a Game's function does (a frame, a rule, a `when`, a value the loader took) with nothing at the call to take what it throws, rejects or leaves behind, so that one traveler's act ends the server's process for everyone · do instead: catch at the call — a frame that makes the server throw closes that one connection, a rule that throws or rejects refuses that one batch — and send one such frame or rule through a real process in the chunk's own tests, asserting that another traveler's next call is still answered · caught by: the breaker's file (for the dispatcher `tests/break/M1-11.ends-the-server.test.ts`, run by C2) and C7, question 3; for a seam that has no such file yet, someone noticing — a candidate for a check · from: M1-07 (`M1-07.review1.md`, medium, `modules/server/sessions.ts:18`, "preventable by plan", scope any-project), M1-11 (`M1-11.break.md`, three failing tests, a high) and `M1-11.review2.md` (medium, "preventable by plan", open: a promise a rule makes and does not hand over, `modules/server/dispatch/batch.ts:39`) · cost: part of 1 re-dispatch (M1-11b) and a second review round · last fired: M1-11
- G-04 · undoing a refused or runaway unit by taking back only what its own action changed, or by putting back a copy made too early or too wide, so that an entry, a seat or a second action the unit also holds is left behind or taken back twice · do instead: the unit puts back in one step everything it holds — each action, each entry with its seat, what the hub and the store were told — and its first test compares all that the Room, the hub and the store hold before the unit and after its undo, once for each kind of input a unit can hold (an act, an entry, a tick of several) · caught by: `tests/break/M1-14.what-was-undone.test.ts` and `modules/server/dispatch/order.test.ts` > "a tick that runs away is undone whole" (both run by C2); for a kind of input these do not hold, C7 question 3 — a review question and no command, so a candidate for a check · from: M1-14 (`M1-14.review1.md`, medium, `modules/server/rooms/index.ts:124`, and `M1-14.break.md`, a failing file: an entry whose unit runs away) and M1-15 (`M1-15.review1.md`, high, `modules/server/dispatch/index.ts:218`), each "preventable by plan" · cost: 2 re-dispatches (M1-14b, M1-15b) and two second review rounds · last fired: M1-15
- G-05 · making a scenario line that only reads (`+`, `-`, `~`, `can`, `cannot`) send something of its own under the name it is written for — a `wait` or a `look --as <name>` on a new connection — so that the assertion makes a traveler nobody played, or judges the list of a surface other than the sender's · do instead: a reading line sends nothing as anyone; it judges what the sender's own surface was already sent (its reply, its command list, its backlog), and a name with nothing to read is refused when the file is read; each new kind of sender or of line comes with a file that asserts, after the reading line, that the hub holds no such traveler (`- <name>`) and that `can` and `cannot` fail the other way round · caught by: `tests/scenarios/break/M1-18.a-stage-line-makes-no-traveler.scn` and `M1-18.can-reads-the-sender.scn` (C3), and `modules/text/surfaces.test.ts` > "can under a companion's line and under a stage's reads the list that surface was sent, …" (C2); for a line kind these do not hold, the breaker — someone noticing, so a candidate for a check · from: M1-17 (`M1-17.review1.md`, medium, `modules/text/scenario/play.ts:157`, "preventable by testing", and `M1-17.break.md`, `an-assertion-reads`) and M1-18 (`M1-18.review1.md`, low, `play.ts:202`, "preventable by plan", and `M1-18.break.md`, two failing files) · cost: 2 re-dispatches (M1-17b, M1-18b) and two second review rounds · last fired: M1-18

## Retired

None yet.
