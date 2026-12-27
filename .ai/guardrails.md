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

## Retired

None yet.
