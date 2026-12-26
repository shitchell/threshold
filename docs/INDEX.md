# threshold — V1 Documentation Index

> ⚠ **2026-12-26 — direction changed.** The owner ended the planning phase and set a new path (game sketches → a new phased plan → a PM-run build of v0). **Start at [`.ai/STATE.md`](../.ai/STATE.md).** This document is from the 2026-07 planning round and is source material only; where it disagrees with `.gvp/` or `.ai/STATE.md`, those win.

The map of everything **active** — the docs that compose the current V1 plan/design — grouped by
role, with archived/reference material explicitly separated so the "true" set is unambiguous.

## Canonical — the source of truth
| Doc | Role |
|---|---|
| **`.gvp/`** (`config.yaml`, `library/project.yaml`, `library/implementations/v0.yaml`, `patches/`) | **The GVP library** — goals/values/principles/rules + decisions D1–D36. **Canonical over everything** (`project:R8`): when a doc disagrees with the library, the library wins. |
| **`docs/agents/AGENTS.md`** | The constitution — values, testing charter, conventions. Every agent reads this first. |
| **`docs/plans/2026-07-19-threshold-design.md`** | The **frozen design spec** — canonical for *mechanics* (§1–20). |
| **`docs/plans/2026-07-19-v1-plan.md`** | The phased **V1 plan** (Phase 0–5) + acceptance criteria. |
| **`docs/plans/2026-07-21-v1-stages.md`** | The **executable stages** S0–S5 (what the supervisor fires one workflow per). |
| **`GLOSSARY.md`** | Vocabulary **single-source-of-truth** (Realm/Place/Room, ItemHandle, RoomState, …). |

## Execution machinery (how we build)
| Doc | Role |
|---|---|
| **`docs/agents/EXECUTION.md`** | The playbook — gated phase-workflows, the six gates, the guiding-element gate. |
| **`docs/agents/TESTING.md`** | The "verify without eyes" charter — verification-requirement vocab, the eyeless toolkit. |
| **`docs/agents/IDENTITIES.md`** | The agent roster — supervisor + planner/implementer/tester/reviewer. |
| **`.claude/workflows/threshold-stage.mjs`** | The executable stage-workflow itself (not a doc, but the runnable heart of the above). |

## Ledgers / parking lots (active, tracked)
| Doc | Role |
|---|---|
| **`docs/DEFERRALS.md`** | The deferral ledger (`R6`) — DL1–DL14, each with a trigger. |
| **`user-wants.md`** | Deferred-wants parking lot (features deliberately not built). |

## Supporting — active but *not* canonical spec
| Doc | Role |
|---|---|
| **`docs/LESSONS.md`** | POC lessons carried into V1 (reference, informs the plan). |
| **`docs/plans/2026-07-19-execution-framework.md`** | ⚠️ **Exploratory *report*** — its own header marks it a "future option," **superseded as the method by `EXECUTION.md`**. Kept for the idea inventory, not authoritative. |
| **`README.md`** | Repo overview. |

## Archived — **NOT active** (reference only, superseded)
`docs/archive/DECISIONS.md` (pre-GVP, superseded by `.gvp/`) · `docs/archive/NOTES.md` (brainstorm) ·
`docs/archive/POC-CHARTER.md` (POC validation evidence)

---

**Reading / authority order:** `AGENTS.md` → `TESTING.md` → `IDENTITIES.md` → `v1-stages` → `v1-plan`
→ `threshold-design` → the `.gvp/` library, with **`.gvp/` canonical** over any prose doc. The one to
watch is `execution-framework.md` — the only active file that's deliberately *not* authoritative, so
it's the easiest to mistake for current method.

---

> **Lifecycle — this is a V1 index.** This index maps the **V1** plan/design set. What happens on V1
> completion:
>
> - **Persist (stay active past V1):** `docs/LESSONS.md` (the lessons accumulator) and
>   `docs/agents/TESTING.md` (the version-agnostic "verify without eyes" charter — it keeps serving any
>   bug or test work in V2+). Plus the enduring **spine that already lives outside `docs/`**: the
>   `.gvp/` library and root `GLOSSARY.md` (values, decisions, vocabulary).
> - **Ledgers — migrate, do NOT cold-archive:** `docs/DEFERRALS.md` and `user-wants.md` hold
>   forward-looking, cross-version entries (open triggers like DL5/DL7/DL8/DL9/DL14; V1+ wants).
>   Archiving them wholesale would silently drop tracked deferrals — an `R6` violation. On completion,
>   **migrate the still-open / still-relevant entries into the V2 ledger** and archive only the
>   resolved/consumed ones.
> - **Archive:** the V1-framed plan/design/process docs — this index, `threshold-design`, `v1-plan`,
>   `v1-stages`, `execution-framework`, and the `AGENTS`/`EXECUTION`/`IDENTITIES` charters — into
>   `docs/archive/`, the same way the POC docs were, carrying forward only the validated model and
>   whatever succeeds this set for V2.
>
> To make that archival a single clean move, the pre-flight checklist (`docs/PREFLIGHT.md`) groups the
> V1-specific docs under a **`docs/v1/`** dir, so completion = `mv docs/v1 docs/archive/v1`.
