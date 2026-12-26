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

None yet.

## Retired

None yet.
