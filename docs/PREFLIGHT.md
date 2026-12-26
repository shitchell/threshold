# threshold — V1 Pre-flight Checklist

> ⚠ **2026-12-26 — direction changed.** The owner ended the planning phase and set a new path (game sketches → a new phased plan → a PM-run build of v0). **Start at [`.ai/STATE.md`](../.ai/STATE.md).** This document is from the 2026-07 planning round and is source material only; where it disagrees with `.gvp/` or `.ai/STATE.md`, those win.

TODOs to clear before firing V1 execution (S0). A living list — check items off as they land.
This is a V1-lifecycle doc (it archives with the V1 set — see `docs/INDEX.md`).

## Before execution

- [ ] **Fresh-session alignment review** (`EXECUTION.md` pre-exec sequence, gate 2) — re-walk
      plan + design + GVP with fresh eyes for gaps/coherence.
      *In progress (2026-07-22 session): captured D36 (fresh-build fork), D32 (codec scoping), D14
      (companion-seam v0 line), P16/P17 (personal lib), DL10 (done) + DL14, V9→P16 + P7 hardening,
      design §13 + S4 acceptance reconciled.*

- [ ] **Reorganize V1-specific docs under a `docs/v1/` dir** so post-V1 archival is one move
      (`mv docs/v1 docs/archive/v1`).
      - **Move into `docs/v1/`:** `plans/2026-07-19-threshold-design.md`,
        `plans/2026-07-19-v1-plan.md`, `plans/2026-07-21-v1-stages.md`,
        `plans/2026-07-19-execution-framework.md`, `agents/AGENTS.md`, `agents/EXECUTION.md`,
        `agents/IDENTITIES.md`, `INDEX.md`, and this checklist.
      - **Stays active (do NOT move):** `docs/LESSONS.md`, `docs/agents/TESTING.md`; and at root
        `GLOSSARY.md`, `README.md`, `.gvp/`.
      - **Ledgers stay put, handled at archival (migrate open, archive resolved):**
        `docs/DEFERRALS.md`, `user-wants.md`.
      - ⚠ **Load-bearing sub-step:** after moving, update **every** cross-reference — the docs cite
        each other by path, and `.claude/workflows/threshold-stage.mjs` **hard-codes** the READS
        paths (`AGENTS`/`TESTING`/`IDENTITIES`/`v1-stages`/`design`/`GLOSSARY`). A stale path silently
        breaks an agent's reading (`ai-common:C2`). Grep for every old path, fix all hits, then re-run
        the workflow **dry-run** to confirm nothing dangles.

- [ ] Update `docs/INDEX.md` (and this file's) paths after the reorg.

- [ ] **Confirm the runtime supervisor + gate-3 procedure** — who/what plays the long-lived
      supervisor (fires one workflow per stage, runs the go/no-go + visual gates), and the final
      kosher-check steps.

## Stage-gated (not S0 blockers — must land before their stage)

- [ ] **Resolve DL13** — the condition/PlayerState **effect-scope model** — **before S2**. The
      stage-workflow planner is built to refuse S2 (`blockedOn`) until it's decided (design §9b).

## Execution

- [ ] **Gate 3 — final kosher-check, then fire S0** in a fresh session:
      `Workflow(threshold-stage, {stage:"S0"})`. Then proceed S0 → S1a → … per the go/no-go gates
      (human visual gate from S3a onward).

## Housekeeping

- [ ] Commit `docs/INDEX.md` + this checklist.
- [ ] On V1 completion: execute the archival move + ledger migration per `docs/INDEX.md` lifecycle note.
