# Lessons — what this build learned that a later build should not pay for again

**This file starts empty. It collects what the v0 build learned about building with agents — not about Threshold's
design, which lives in the `.gvp/` library, and not mistakes of one chunk, which live in `.ai/guardrails.md`.** It
is a queue: the build agents add lines, and whoever reflects on a milestone decides what each line becomes.

## How this file changes

- **Who writes.** The phase manager, in its closing chunk. The PM, when it writes a milestone report. A worker
  never does; a worker's lessons reach here through its result and its FRICTION block.
- **What earns a line.** A review finding whose scope is `any-project`. Something that cost far more than its
  estimate, with the number. A rule in a brief that was broken although it was written down, and what would have
  caught it. A tool or a step that turned out not to be needed. A place where two documents disagreed and what the
  disagreement cost.
- **Its form.** One entry, at most four lines:

  `L-NN · <date> · <phase or chunk> · scope: this-project | any-project`
  `observed: <what happened — a command, a count, a file; not an opinion>`
  `cost: <tokens, re-dispatches, or "none yet">`
  `therefore: <the change it suggests, and where: a brief, the plan, a gate, a tool, the ai-infra skill>`
- **Observations only.** A line says what was seen. A guess about cause is marked as a guess.
- **Nothing is generalised here.** A build agent does not turn a lesson into a rule, edit the `ai-infra` skill or
  open a failure-mode category. Entries with scope `any-project` are carried to
  `/home/guy/code/git/github.com/shitchell/ai-infra/registry/LESSONS.md` by the top session, after a milestone,
  with the owner's say.
- **The older file** `docs/LESSONS.md` holds the prototype's lessons of 2026-07. It is source material and is not
  continued here.

## Entries

None yet.
