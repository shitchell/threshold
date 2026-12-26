# threshold — Deferral Ledger

The mechanism behind rule **R6 (No silent or untracked deferral)**. **Everything** we choose not to
do now — a bug, a review finding, tech-debt, "polish later", *no matter how small* — is logged here
with a **concrete trigger/condition** for when it gets fixed. The **deferral gate** (`EXECUTION.md`,
run at every review + phase-close) enforces: no untracked deferral; any entry whose trigger has
**fired** is actioned before its phase can close. This is how *for-funsies* (V6) stays funsies
without the framework accumulating silent debt (V9).

> Scope: this ledger holds **deferred findings/debt** and **trigger-gated future work**. Planned V1
> build work lives in `docs/plans/2026-07-19-v1-plan.md` (phases); feature *wants* live in
> `user-wants.md`. Nothing is deferred *only* by living in those — it lives here too if it needs a
> guaranteed fix trigger.

Status: `open` · `done` · `superseded`.

## Deferred findings / debt (with fix triggers)

| # | Item | Why deferred | Trigger / condition | Logged | Status |
|---|---|---|---|---|---|
| DL1 | GVP library is a single document → 48× `W005` noise | — | Resolved 2026-07-20: split into `project` + `implementations/v0`; residual 9× W005 (project elements intentionally self-contained) suppressed with a documented reason in `.gvp/config.yaml` | 2026-07-20 | **done** |
| DL2 | `D17` ref points at the `trivia` const, not the `capabilities` property it means (parser can't resolve a nested object key) | cairn ref resolves exported symbols, not literal-object keys | **When the Manifest validator is built (Phase 1)** — re-ref to the real validated structure | 2026-07-20 | open |
| DL3 | `cairn validate --coverage` shows 546× `W012` (repo identifiers not traced to any decision) | Refs accumulate as we build; POC code predates the GVP lib | **Each phase adds `refs`** (traceability gate); condition: W012 count trends *down* per phase, not up | 2026-07-20 | open |
| DL4 | Guidance mapping questions (e.g. `P1` scoping) | — | Resolved 2026-07-20: `P1` moved into `implementations/v0` and REVERSED to "Plan ahead — YMNI" per user; guidance reviewed in the pane | 2026-07-20 | **done** |
| DL10 | `C1`/`C2` are typed as GVP **constraints** but are chosen DECISIONS (constraints are *external*; browsers-only + server-authority are decided, already captured by `D2`) | cairn has no in-place category change / element delete → needs a small v0 rebuild; the convergence workflow is about to reshape guiding elements anyway | **Library finalization, after the convergence loop (steps 4–5)** — reclassify (fold into/near `D2`; empty the Constraints category). **Resolved 2026-07-20 (commit `993657a`):** C1/C2 converted to decisions, Constraints category emptied; verified 2026-07-21 (no `C1`/`C2` remain in `v0.yaml`). | 2026-07-20 | **done** |
| DL11 | `project` has a cosmetic ID gap at principle `P6` (`W009`), since P1/P6 moved to v0 | Closing it means renumbering + rewiring all P-references — not worth it now | **Next full guidance restructure** (low priority) — renumber project principles contiguously, or leave | 2026-07-20 | open |
| DL13 | Condition/PlayerState **effect-scope model** is undecided (design §9b) — when `poisoned` drains health, is that a Realm-level deduction or a per-Place opt-in effect? The opt-in-render-conditions mechanism must be designed **abstractly** (a Game can nullify/ignore/transform ANY PlayerState element, not just hard-coded conditions). Leaning: opt-in to render present conditions. | Needs its own design discussion; don't lock the mechanism to specific conditions | **Before building Vitals/Status (Phase 2)** — decide the scope model + the abstract opt-in interface, update design §9b | 2026-07-21 | **done** — resolved 2026-12-26 by `v0:D40` (dormant unless a Game opts in) + `v0:D41` (one policy chain) |

## Trigger-gated future work (pulled in on demand — not phased)

| # | Item | Trigger / condition | Logged | Status |
|---|---|---|---|---|
| DL5 | Netcode tier 3 (client prediction + reconciliation) | First real-time cross-network game that measurably feels laggy | 2026-07-20 | open |
| DL6 | Scoped shared-state tree (D34) | **Superseded 2026-07-21:** no longer deferred — D34 changed to **build the scoped-shared-state tree UPFRONT as first-class** for all tiers (retrofitting is issue-prone; upfront is cheap — YMNI). Now a Phase-1 build item (`v1-plan.md`), not a trigger-gated deferral. | 2026-07-20 | **superseded** |
| DL7 | Ambitious-3D draw-call follow-up perf spike (real GPU + shadows + a reliable WebGPU number) | **Before** building an Unturned/Minecraft-tier game (not before) | 2026-07-20 | open |
| DL8 | Unity / other non-Three client (D33 makes it possible) | A concrete need for a native/other client (V1+) | 2026-07-20 | open |
| DL9 | Feature flex-points: teams/factions, Realm clock, Game-level persistent world state, Server-scope PlayerState, Status stacking/immunity (see `user-wants.md`) | When a concrete game needs each | 2026-07-20 | open |
| DL12 | Alternative netcode strategies beyond server-authority (rollback, lockstep, deterministic peer sim) were **never weighed** — server-authority was chosen outright, so these are **deferred, not explicitly rejected** (surfaced from the archived DECISIONS.md ledger; per R6 no deferral stays untracked) | If server-authority proves inadequate for a specific real-time game (paired with the netcode tier-3 trigger, DL5) — weigh the alternatives then | 2026-07-21 | open |
| DL14 | Companion **info-view second-screen** *features* (phone minimap, placeable base-cam/monitor, spectator angle). The surface=role **seam** ships **and is validated** in v0 (multi-client harness, S4); only the rendered info-view features are deferred (D14; `me:personal:P17`) | **The first game that genuinely needs a second-screen view** (a per-player-view spatial/FPS-style game) — wire the feature in then; if the validated seam makes it trivial *before* then, include it opportunistically. Not v0 otherwise | 2026-07-22 | open |
