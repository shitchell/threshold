# threshold — Execution Framework (report)

> **Status (2026-07-21): exploratory report — see the resolution below.** This captures the
> "lets-discuss-execution" fork's *full* analysis, including the ambitious PM/TL/Planner "Claude Org"
> revival. **The actual decision the user settled on is narrower:** execute with **GVP/cairn +
> project-specific Claude Workflow(s)** — NOT the full PM/TL/Planner org up front. The
> multi-role org / portable-kit ideas here are a *future option*, grown only if coordination pain at
> solo/small scale actually demands them (right-size — `project:P14`); do not build the org
> speculatively. The live method is `docs/agents/EXECUTION.md` (the gated phase-workflow + the
> guiding-element gate). Read this report for the reasoning and the concept-mapping; read EXECUTION.md
> for what we actually do.

A self-contained report on how to *execute* threshold V1 (and a portable, reusable agentic-dev
framework), synthesized from the user's existing hooks/workflows/GVP systems. Written so a future
Claude or human can pick this up cold: it records **the ask**, **everything read + where it lives on
disk**, **what was found**, and **the recommendation**.

---

## 0. The ask

Forked thread "lets-discuss-execution". Directive + follow-ups:

- **Execute threshold V1 using:** SDD (subagent-driven development) + **Claude Workflows** + **Cairn/GVP**.
- **Incorporate the user's deterministic-check hooks** (rigid gates) — and analyze which are now
  **redundant** with Workflow gates vs still useful.
- **Translate the user's existing multi-agent workflows** into Claude Workflows.
- **Revive the "Claude Org" design** (a `claudeworker` utility): a **PM** worker (manages GVP + tickets
  + chat threads, delegates, does *not* review code) that keeps a **TL** (Technical Lead) running (owns
  architecture, dispatches tickets to single-subagent vs full-workflow), plus a **Planner/Requirements**
  agent (back-and-forth design → a `DECISIONS.md`, keeps PM context clean of dead ends). Overarching
  themes: **(1)** minimal context pollution, **(2)** seamless agent refresh (kill + respawn picks up via
  logs/status), **(3)** separation of concerns.
- **Constraint that killed the original:** it relied on headless `claude -p` calls (to nest supervisors,
  because *Tasks cannot spawn sub-Tasks*), and Anthropic's routing of headless CC through **API billing**
  (not subscription) made it prohibitively expensive.
- **Goal:** achieve the same via **Workflows + subagents nesting to depth 4**, and build a **general,
  portable framework reusable across projects** — not just threshold.

---

## 1. Reference map — where everything lives on disk (what came before)

### threshold (this project) — `~/code/git/github.com/shitchell/threshold/`
- `docs/plans/2026-07-19-threshold-design.md` — the **frozen design spec** (canonical).
- `docs/archive/DECISIONS.md` — decision record **D1–D35** (verbatim rationale, inferred GVP, refs).
- `docs/archive/POC-CHARTER.md` — POC purpose + **validation tracker** (rows 1–15; 1–13 ✅, 15 ✅-floor).
- `docs/LESSONS.md` — lessons → V1 + the **perf-spike results**.
- `docs/agents/AGENTS.md` — the **agent charter** (values / testing / workflow-escalation / conventions).
- `docs/plans/2026-07-19-v1-plan.md` — the **V1 phase roadmap** (Phase 0→6+).
- `packages/{core,server,web}` — the POC code; `packages/web/perf/` — the Three.js perf harness.
- `docs/archive/NOTES.md` / `GLOSSARY.md` — historical brainstorm scratch (superseded banners).
- `user-wants.md` — deferred-wants parking lot.
- Branch: `build/poc-scaffold` (~26 commits). POC complete; at the V1 decision.

### Hooks — `~/code/git/github.com/shitchell/claude-hooks/`
Two flavors (both the *deterministic floor*):
- **SessionStart context-generators** — `claude/{session-log, generate-tool-docs, generate-docs-index,
  project-overview}/` (the `generate-tool-docs` hook is what produced `TOOLS.md` at *this* session's start).
- **Git pre-commit gates** — `git/no-verify/` and `git/diagrams/{python,typescript,golang,javascript}/`,
  including per-language `validate-architecture.mjs` (deterministic architecture-conformance check) +
  `generate-diagrams`.

### Workflows / identities — `~/code/git/github.com/shitchell/lan-uploader/_work/identities/`
Staged role-pipelines with **structural gates**:
- `bugfix/{00_supervisor,01_analyst,02_tester,03_developer,04_validator}.md` + **`DESIGN_DECISIONS.md`** + README.
- `feature/{00_supervisor,01_analyst,02_developer,03_tester,04_validator}.md` + **`WORKFLOW_ANALYSIS.md`** +
  `BUGFIX_ELEMENTS_FOR_FEATURE.md`.
- `test-coverage/{00_supervisor,01_analyst,02_tester,03_breaker,04_validator}.md`.
- The **multi-level supervisor architecture** is documented in `~/code/git/github.com/shitchell/lan-uploader/.claude/CLAUDE.md`
  (Supervisor0 → Supervisor1 = `{workflow}-supervisor` agent → Supervisor2 reads `00_supervisor.md` →
  `Task(general-purpose)` runs an identity; the `-p` layer exists because Tasks can't spawn sub-Tasks).

### Cairn / GVP — `~/.claude/skills/cairn/`
- `SKILL.md` (read), `workflow-full.md`, `guiding-element-review.md`, `schema-reference.md`,
  `import-patch.md` (import-patch deferred until we migrate `docs/archive/DECISIONS.md` → `.gvp/`).
- GVP = **G**oals/**V**alues/**C**onstraints (root) → **P**rinciples/**H**euristics/**R**ules (guiding) →
  **D**ecisions (guided) → code via `refs`. Core stance: **humans review guiding elements, not decisions.**

### "Claude Org" (`claudeworker`) — conceptual (source not read)
PM / TL / Planner roles; now dead due to the headless-`-p` → API-cost change. Its *philosophy* (context
management, seamless refresh, separation of concerns) is what we revive with Workflows + nested subagents.

---

## 2. What was read + what each is

- **claude-hooks:** context-gen (SessionStart) + deterministic git pre-commit gates. The unbypassable
  mechanical floor.
- **`bugfix/DESIGN_DECISIONS.md` — the crown jewel.** Explicit lesson: *"'please don't do the bad thing'
  instructions fail — the agent already knew; **structure works**."* Concrete structural mechanisms:
  dual-test (success + a `BUG-{ID}` detection test whose assertion names the bug), the **causality check**
  (validator reverts fix → tests must FAIL → restore → PASS → no regressions), **clean-slate** (`.head` +
  `git reset --hard`), **OBS-N/HYP-N** epistemic hygiene (observed vs conjecture), minimal-changes-only,
  chunks-for-everything, even-numbered-failure human review, validator *limited* powers (locators/timeouts
  only), `MONITOR.md` logging, `prompt_template` frontmatter for reproducibility.
- **`feature/WORKFLOW_ANALYSIS.md`:** why feature was weaker than bugfix — **developer-before-tester**
  invites tests that align to the implementation (not the ticket); no debugging protocol (agents said
  "probably environment" instead of checking the console); vague "Verification" vs bugfix's evidence-bearing
  "Proof Works". Fixes = **test-first ordering**, **ticket→test traceability**, **evidence requirements**.
- **cairn `SKILL.md`:** the GVP taxonomy + `maps_to`/`refs` + guiding-element review + edit-through-the-tool.

**These systems already embody threshold's `AGENTS.md` values — but structurally enforced.** That is the
insight to carry forward.

---

## 3. Findings

### The unlock
**Workflows + subagents nesting to depth 4 reproduce the entire multi-level supervisor / Claude-Org
in-session, on subscription.** Depth-4 nesting removes the "Tasks can't spawn sub-Tasks" constraint that
forced headless `claude -p`; in-session execution removes the API cost. **The `-p` plumbing is obsolete;
the identities / gates / tickets / GVP philosophy is preserved and improves** (no cross-process context loss).

### Design axiom to preserve
**Structural verification over instructions.** Encode correctness in *hooks + Workflow gates + schemas*,
not prose the agent can rationalize past. (Their `DESIGN_DECISIONS` proves it; `AGENTS.md` states it.)

### Concept mapping
| Your concept | Claude-native |
|---|---|
| Supervisor0/1/2 (headless `-p`) | Workflow orchestration + nested subagents (depth 4) — drop the `-p` hack |
| `claudeworker` **PM** (GVP, tickets, chats, delegate; no code review) | long-lived orchestrator role + Cairn `.gvp/` + a **file-backed ticket/status store** (fresh PM resumes) |
| `claudeworker` **TL** (arch overview; single-agent vs workflow) | Workflow-dispatch layer: read ticket → `agent()` vs a full Workflow |
| **Planner** → `DECISIONS.md` | a `superpowers:brainstorming` subagent returning a DECISIONS/GVP patch; keeps PM context clean |
| identity files `00..04` | Workflow `pipeline()` stages / reusable `agentType`s |
| causality check / dual-test / ID-traceability / Proof-Works | split: mechanical → **hooks**; judgment → **Workflow review-gate stages** |
| chunks | per-task subagents / `pipeline()` items |
| `.head` + `git reset` clean-slate | Workflow `isolation:'worktree'` (discard on fail) |
| `MONITOR.md` / shared files | Workflow logs + file-backed status + the GVP record |
| human review @ even failures / AUTHORITATIVE | retry-≤3-**then-escalate** gate + Cairn **guiding-element review** |

### Redundancy resolution
- **Obsolete:** the headless multi-level supervisor plumbing.
- **Hooks = deterministic floor** (keep): `validate-architecture`, tests-pass-to-commit, format/lint-on-write,
  secret-scan, SessionStart context-gen. *Where a Workflow step re-does a hook, delete it and read the
  hook's result.*
- **Workflow gates = judgment ceiling:** causality check, ticket→test traceability, "is this a real test."
  *Where an identity uses prose to police something mechanical, **demote it to a hook**.*

---

## 4. Recommendation — how to execute

### 4a. Translate an identity → a Workflow (bugfix, concretely)
```js
export const meta = { name:'bugfix', description:'analyst→tester→developer→validator, retry≤3→escalate',
  phases:[{title:'Analyze'},{title:'Test'},{title:'Fix'},{title:'Validate'}] }
const ticket = args.ticket; let attempt = 0, verdict = null
while (attempt < 3 && !verdict?.pass) {
  attempt++
  const analysis = await agent(`ANALYST. Ticket ${ticket}. Record OBS-N (observed) vs HYP-N (conjecture).`, { agentType:'analyst', schema: ANALYSIS })
  await agent(`TESTER. Dual tests: success + a BUG-${ticket} detection test whose assertion names the bug. Tests define correctness = the TICKET, not current code. Commit failing tests first.`, { agentType:'tester', schema: TESTS })
  await agent(`DEVELOPER. MINIMAL change only. Make them pass. Report "Proof Works": real test output + logs.`, { agentType:'developer', schema: FIX, isolation:'worktree' })
  verdict = await agent(`VALIDATOR. CAUSALITY: revert→tests FAIL→restore→PASS→no regressions. Assert BUG-${ticket} present; verify tests map to the TICKET not the impl.`, { agentType:'validator', schema: VERDICT })
  if (!verdict.pass && attempt % 2 === 0) log(`human checkpoint (attempt ${attempt})`)
}
if (!verdict?.pass) return { escalate:true, ticket, pattern: verdict?.failurePattern } // → PM/human, nip-the-pattern
```
Structural gates survive as **schemas + the causality stage**; `.head`/reset → worktree isolation;
even-failure review → the `attempt%2` checkpoint + escalation. (Feature uses **test-first ordering** per
`WORKFLOW_ANALYSIS.md`: analyst → tester → developer → validator, with `FEATURE-{ID}` traceability.)

### 4b. The portable framework (v0 — reusable across projects)
A drop-in kit (repo or skill) with six parts:
1. **`.gvp/`** (Cairn) — goals/values/principles/rules; decisions traced; guiding-element review.
2. **File-backed ticket + status store** (`tickets/{open,active,done}`, `STATUS.md`) — the seamless-refresh
   substrate: kill/respawn the PM and it resumes from files (the `claudeworker` goal, achieved natively).
3. **Workflow library** — `feature/bugfix/test-coverage.workflow.js` (the identities, translated;
   parameterized by ticket; retry-≤3→escalate).
4. **Role `agentType`s** — analyst / developer / tester / validator / reviewer + PM / TL / planner
   (identity files → agent definitions).
5. **Hooks pack** — the deterministic floor (per-language `validate-architecture`, tests-pass-to-commit,
   format, secret-scan, SessionStart context-gen).
6. **Entry roles** — **PM** (long-lived: tickets + GVP + delegate, no code review), **TL** (dispatch:
   single-agent vs Workflow), **Planner** (brainstorm → GVP/decisions patch).

### 4c. Applied to threshold V1
- **Phase 0 installs the kit:** migrate `docs/archive/DECISIONS.md → .gvp/` (Cairn `import`); install the
  deterministic hooks as the floor; V1 phases (from `v1-plan.md`) become epics/tickets in the store.
- **Small/sequential phases (0–2):** manual **SDD** (fresh subagent per task; hooks gate; orchestrator
  reviews between). Don't Workflow it — overkill.
- **Parallel/high-risk phases (4: many games/components):** lift into the **feature Workflow** (fan-out +
  retry→escalate).
- `AGENTS.md` + the structural gates + the hooks reinforce each other (values stated, then enforced).

### 4d. Sequencing (first concrete moves)
1. Stand up the **`.gvp/`** library (migrate D1–D35) + **guiding-element review** — the alignment spine.
2. Install the **deterministic hooks** (floor) in the threshold repo.
3. Translate **one** identity (bugfix) into a Workflow script as the reference; validate on a real ticket.
4. Add the **ticket/status store** + the **PM/TL/Planner** entry roles.
5. Only then generalize the kit out of threshold into a portable repo/skill.

---

## 5. Pending / not-yet-read (honest gaps)

- **Cairn docs** `workflow-full.md`, `guiding-element-review.md`, `schema-reference.md` — needed to nail the
  exact `.gvp/` element schema + the migration; `import-patch.md` deferred per the user until migration time.
- **Identity bodies** — only `WORKFLOW_ANALYSIS.md` + `bugfix/DESIGN_DECISIONS.md` were read in full; the
  individual `00_supervisor`…`04_validator` prompts and the `test-coverage` pipeline weren't.
- **Per-hook classification** (keep / redundant / promote-to-hook) needs a read of each actual hook script.
- **`claudeworker` source** — conceptual only (project dead); revived by design, not by reading its code.

**Two concrete passes remain:** (a) the `.gvp/` element schema against `cairn/schema-reference.md`;
(b) per-hook keep/promote classification against the actual scripts.
