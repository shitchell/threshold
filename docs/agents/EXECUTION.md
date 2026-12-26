# threshold — V1 Execution Playbook (gated phase-workflows + GVP)

> ⚠ **2026-12-26 — direction changed.** The owner ended the planning phase and set a new path (game sketches → a new phased plan → a PM-run build of v0). **Start at [`.ai/STATE.md`](../../.ai/STATE.md).** This document is from the 2026-07 planning round and is source material only; where it disagrees with `.gvp/` or `.ai/STATE.md`, those win.

**How we build V1.** Read alongside `AGENTS.md` (the values/testing charter), `TESTING.md` (the
make-or-break "verify without eyes" charter — the per-stage verification arrays this doc's planner
checks), the V1 plan (`docs/plans/2026-07-19-v1-plan.md`, the phases), and the `.gvp/` library (the
guidance + decisions). This doc is the *method*: how work flows, where the gates are, and who reviews what.

> **The `.gvp/` library is canonical** (`project:R8`). This playbook and every other doc *describe*
> the guidance; when they disagree with the library, the library wins and the doc is corrected.
> Requires **cairn ≥ 2.1.2** (the version whose alias-prefixed inherited references work — the
> library inherits the personal `gvp-docs` lib as `me`, e.g. `me:code/common:CP15`).

## Two layers

1. **Guidance (GVP / cairn).** The `.gvp/` library holds **guiding elements** — goals, values,
   user-requirements, exclusions, principles, heuristics, rules — plus **decisions** (the *guided
   output*). Guidance is durable and small; decisions scale freely beneath it, each `maps_to` the
   guidance it follows and `refs` the code it produced. The project library **inherits** enduring
   personal guidance (`me:personal:*`, `me:code/common:*`) — e.g. the guiding-element gate itself is
   the inherited `personal:H5`, and "humans review guidance not decisions" is `personal:P15`.
2. **Execution (phase-workflows).** Each V1 phase is built by a **gated workflow** — deterministic
   orchestration (implement → test → review, with retry/escalate) over agents, with the gates below.

## Pre-execution sequence (do these BEFORE any phase runs)

The plan/design/GVP are reconciled and execution-ready, but three gates come first:

1. **Design *how* we execute.** Settle the concrete execution machinery: the agent **identities**
   (implementer / tester / reviewer / planner, …), which **Claude Workflow(s)** wrap them, the
   **shared execution flow** used across all stages, and where an individual stage **needs a
   different flow or a hard-coded per-stage planning/review checkpoint** — i.e. a step that asks
   "does *this* stage need something in its workflow we didn't foresee at the outset?" before it
   runs. Then **put the pieces in place and restructure** the design/plan as needed (splitting phases
   into stages/chunks per what this step decides). Guided by `project:P14` (right-size — build the
   org/workflow the work needs, not a speculative one) and the `execution-framework.md` report
   (its `PM/TL/Planner` kit is an *option*, not a mandate).
2. **Fresh-session alignment review.** A separate, meticulous review — the human + a fresh Claude in
   a new session — walking back through **plan + design + GVP** one more time to confirm alignment
   and that everything is captured. (Fresh eyes, full context, no accumulated bias.)
3. **Final kosher-check**, then **execute** (launch in a fresh session).

Until 1–3 are done, treat the per-phase flow below as the *target* method, not yet in motion.

## The keystone: the guiding-element gate (cairn `personal:H5`, inherited)

**Humans review the guidance, not the decisions.** When any work needs a decision:

```
Do the existing guiding elements yield a SINGLE reasonable decision?
├─ YES → record it, CITE the element(s) it follows from (maps_to), proceed. No human review.
└─ NO (multiple reasonable options) →
     1. weigh the options against existing guidance,
     2. pick one,
     3. AUTHOR the guiding element(s) that make that choice unambiguous next time (a cairn patch),
     4. surface THAT guiding-element patch — not the decision — for human review,
     5. on approval, apply it; the decision now follows unambiguously.
```

**The deliverable when guidance is silent/ambiguous is a guiding-element patch — never "please bless
this decision."** If you're about to ask the human to approve a *decision* or a *diff*, stop: either
it already follows from guidance (cite it) or you owe a guiding-element patch that makes it follow.

### Deriving guidance — the "twinsies" heuristic

The guiding element(s) that make a decision **unambiguous** are *twinsies* with that decision's
**rationale** — especially the part of the rationale that favors *this* choice over the
**alternatives** (its `considered` / "why-not"). So to find missing guidance: read each decision's
rationale + alternative-rejections; the "why this over that" reasoning *is* a latent value /
principle / heuristic. If it isn't yet an explicit guiding element, that's the gap to author. (This
is how the convergence workflow fills gaps — mine decisions' rationale to derive the guidance that
would have produced them.)

## Human touchpoints (small + stable — the whole point)

The human reviews exactly two things:
1. **Guiding-element patches** — new/changed goals/values/constraints/principles/heuristics/rules.
2. **Phase/stage go/no-go** — proceed from one stage to the next. **Once any UI exists (stage S3a
   onward), this go/no-go includes a mandatory human *visual* check** — the human looks at the running
   app before approving, on **every** stage-close, even a stage that didn't touch UI (a Claude has no
   eyes; a UI regression can come from anywhere). See `2026-07-21-v1-stages.md` → "Human visual gate."

**Not** individual decisions, **not** code diffs, **not** each agent's output. Review attention is a
scarce, high-leverage resource; it belongs on the guidance that shapes *all future* work.

## Per-phase flow

Each phase (V1 plan) runs this loop:

1. **Kickoff.** Write a *detailed* implementation plan for the phase (superpowers:writing-plans).
   Each chunk **cites the decision IDs** it implements (`### Task 3: manifest validator [D12, D17]`).
   Deterministic check: `grep` the plan's decision IDs against the library — every phase-relevant
   decision is covered.
2. **Run the phase-workflow.** A deterministic pipeline over the chunks; each chunk passes the gates
   below; failures loop (retry ≤3) then escalate.
3. **After each chunk:** add cairn **`refs`** (decision → the file/identifier it produced), commit,
   `cairn validate`.
4. **Phase close:** `cairn validate --coverage` (no orphan code, no ref-less decisions), a phase
   review, then the human **go/no-go** to the next phase.

## The stage-workflow shape (one workflow per stage; supervisor fires it)

The intended execution model (finalized when the workflow `.mjs` is built — see the pre-execution
sequence): a **supervisor** ingests all docs and holds the high-level model, then fires **one
workflow per pre-created stage**. The agents below are defined in **`IDENTITIES.md`** (the roster —
supervisor + planner/implementer/tester/reviewer, tester & reviewer *parameterized* by the stage's
`verification` array). Each stage-workflow runs, in order:

1. **Planner fit-check (mandatory first phase).** The planner compares *this* workflow against *this*
   stage — especially its **`verification: [...]` array** (`TESTING.md §2`): does the workflow have a
   harness for every required capability? A workflow good for `unit-pure` server logic is *not* good
   for a `render-canvas` stage. If it fits → proceed. **If not → propose an adjusted workflow (write
   the diff), then EXIT WITH AN ERROR that kills the run.** The supervisor reviews the proposed diff
   **against the high-level model** — ensuring any per-stage workflow change keeps the overall model
   consistent, coherent, and GVP-aligned — and re-runs. (Forward-check: "does the workflow fit what
   we're about to build?")
2. **Implement → Test → Review** over the stage's chunks, through the six gates below (retry ≤3 →
   escalate). Testing obeys `TESTING.md` (assert-without-eyes; break-it-see-red; the eyeless toolkit
   incl. `playlite`).
3. **Retro (mandatory final phase — the self-improving loop).** Every agent (planner/implementer/
   tester/reviewer) emits a small structured **friction / gaps / lessons** report (what fought me,
   what tool was missing, what worked). A consolidation agent aggregates them; the **supervisor**
   reviews the consolidated report against the high-level model and **actions tweaks** — to the
   workflow, an identity, `TESTING.md`, or the model — for the next stage. This is `project:P4`
   (nip the *pattern*, not the symptom) as a feedback loop. **Guidance tweaks go through the
   guiding-element gate** (author the element, human reviews the patch — never silent drift), and the
   friction report **feeds forward into the next stage's planner fit-check.** (Backward-check: "what
   did building it teach us?")

The two checks bracket every stage — the planner's **forward** fit-check and the retro's **backward**
lessons-check — with the supervisor as the single guardian of coherence between them.

## The gates (every chunk passes these, in order)

1. **Guidance gate** — run the guiding-element gate (above). Decision follows guidance → cite +
   proceed; ambiguous → emit a guiding-element patch and pause for human review.
2. **Implementation gate** — built through `core` types + the facade; matches the design/model;
   reads like the surrounding code. No engine leakage into game logic.
3. **Test gate** — real tests through real interfaces, **negative counterparts**, **break-it-see-red**
   confirmed. No `return true`, no logs-as-proof, no coverage theater (`AGENTS.md §2`).
4. **Review gate** — an **adversarial reviewer** tries to break the claim; the orchestrator
   **independently re-runs** verification (typecheck / tests / e2e) and reads the code before
   accepting. Ask: *does the evidence support the claim, or just accompany it?* Check GVP alignment.
5. **Surface-everything + deferral gate (rules R6, R7)** — **every** finding is reported in full;
   nothing "minor" is silently dropped. Each finding is either **fixed now** or **logged in the
   deferral ledger with a concrete trigger** — never omitted, never deferred indefinitely. The
   framework value (V9) is non-negotiable regardless of how for-funsies (V6) the games are.
6. **Traceability gate** — cairn `refs` added (decision ↔ code); `cairn validate --coverage` clean
   (or the gap is logged in the ledger with a trigger).

## Deferral ledger (the mechanism behind R6)

`docs/DEFERRALS.md` is the single ledger for **everything** we choose not to do now — a bug, a
review finding, tech-debt, "polish later" — *no matter how small*. Each entry records: the item, why
it's deferred, a **concrete trigger/condition or date** for when it will be fixed, and status. The
**deferral gate** (run at every review and every phase-close) enforces:
- nothing is deferred without a ledger entry **and** a trigger;
- any deferral whose trigger has **fired** is actioned **before** its phase can close;
- "18 of 20 findings are minor, defer them" is fine **only** if all 18 are logged with triggers.

This is how *for-funsies* stays funsies: the framework never accumulates silent debt (V9).

## Escalation (fail → loop → escalate)

On a gate failure: loop back to implement with the specific defect. **Max 3 attempts.** On the 3rd,
**escalate to the human** with:
1. the failure **pattern** (the class, not the instance),
2. a root-cause hypothesis,
3. a **systemic fix** — usually a **guiding-element patch** or an infra/instruction change (nip the
   pattern, not the symptom),
4. a recommended next action.

## Agents in a phase-workflow (depth ≤ 4: human → orchestrator → manager → worker → sub-worker)

- **Orchestrator (me)** holds the vision + guidance + context; delegates to preserve it; runs the
  gates; **independently verifies** before accepting.
- **Manager** (optional) owns a large chunk and may launch its own implement/test workflows.
- **Worker** implements/tests one unit. **Sub-worker** (e.g. an adversarial reviewer) verifies.
- **Every delegated unit receives:** `AGENTS.md`, the relevant `.gvp/` guidance + decision IDs, an
  explicit deliverable, and **acceptance criteria + how they'll be verified** — up front.
- **Right-size it.** Small/mechanical → direct or one subagent; architectural → the orchestrator's
  context. Don't spin a fleet for a one-file change.

## Traceability discipline (GVP)

- After each chunk: `cairn` **refs** link the decision to the code it produced (bidirectional).
- Periodically: `cairn diff main HEAD` (what decisions did these changes touch?), `cairn review`
  (stale guidance?), `cairn validate --coverage` (**W012** orphan code not traced to a decision;
  **W013** decision with no code).
- Changed guidance → `cairn edit …` with a rationale → `cairn review` token to stamp `reviewed_by`.

## Anti-patterns (earned — do not repeat)

- **Surfacing decisions (or a diff) for approval.** Review the *guidance*; decisions follow. Calling
  a batch of new *decisions* "the guiding-element patch" is the classic miss.
- **Fake/always-green tests, logs-as-proof, coverage theater** (`AGENTS.md`).
- **Claiming "works" from inference** rather than an independently-verified observation.
- **Silently dropping "minor" findings, or deferring without a tracked trigger** (violates R7/R6).
  A review report is relayed *in full*; deferral is a decision made in the open + logged, never by
  omission or an agent quietly deciding something isn't worth mentioning.
- **Agents self-extending scope.** An agent does *exactly* its brief; a scope change means returning
  to the orchestrator, not autonomously building more (and burning tokens). Briefs say so explicitly.
