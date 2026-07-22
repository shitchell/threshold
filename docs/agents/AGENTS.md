# threshold — Agent Guide (values, testing, workflow)

**Every agent reads this first.** It is the constitution for anyone (human or AI) working on
threshold — orchestrators, managers, implementers, testers, reviewers. It exists to keep an
AI-heavy build **honest, aligned with the vision, and resistant to rot.**

## Canonical references (read before acting)
- **Guidance (CANONICAL — the source of truth):** the `.gvp/` cairn library (goals/values/
  principles/rules/decisions). Rule `project:R8` — when any doc disagrees with the library, the
  library wins. Read it with `cairn export --format markdown` (requires **cairn ≥ 2.1.2**). Every
  work item cites the decision IDs it implements and `maps_to`/`refs` the guidance + code.
- **Design (spec):** `docs/plans/2026-07-19-threshold-design.md` — the frozen mechanics spec.
  Canonical for *mechanics*; the library is canonical for *guidance/decisions*.
- **Vocabulary (SOT):** the root `GLOSSARY.md` — the living single-source-of-truth for shared terms
  (`Realm/Place/Room`, affordance, interpreter, tolerant-reader, RoomState, Vitals, PlayerState,
  Manifest, surface role, hard invariants, …). Use these terms; flag any deviation, don't invent
  parallel ones (`project:V4` consistency).
- **V1 plan:** `docs/plans/2026-07-19-v1-plan.md` — phase ordering + per-phase acceptance criteria.
- **Testing charter:** `docs/agents/TESTING.md` — the make-or-break "verify without eyes" doc
  (verification-requirement vocabulary, the eyeless toolkit incl. `playlite`, debug tools, logging
  rules incl. **add-only**). **How we build V1:** `docs/agents/EXECUTION.md`. **The stages:**
  `docs/plans/2026-07-21-v1-stages.md`. **The agent roster:** `docs/agents/IDENTITIES.md`.
- **Deferred wants / ledger:** `user-wants.md` (parked features — do NOT build) + `docs/DEFERRALS.md`
  (the tracked-deferral ledger, `project:R6`).
- **Historical rationale (archived):** `docs/archive/` — `NOTES.md` (brainstorm, batches 1–10),
  `DECISIONS.md` (pre-GVP record, superseded by `.gvp/`), `POC-CHARTER.md` (POC validation evidence).
  Pull lessons/code as reference; none is canonical.
- **This is V1** — a **fresh build** carrying forward the validated model; the POC is *archived*, its
  code borrowed only where it already fits (see the v1-plan). Still: prefer the smallest real slice
  over the polished general thing; do not gold-plate. (For-funsies — `project:V6` — lives in the
  *games*; framework rigor — `project:V9` — is non-negotiable.)

---

## 1. Global values (non-negotiable)

1. **Evidence over assertion.** A claim of "works" requires evidence that would be **red if it
   were false**. A test that cannot fail is not a test. **Logs/debug prints are never proof of
   behavior** — they prove a line executed, nothing more. To claim "X happened," observe X's real
   effect (state changed and was read back; the real recipient received the message; the file was
   written *and re-read*), not a print statement that says so.
2. **Three distinct claims — never conflate.** *compiles* (`tsc`) ≠ *runs* (starts without
   crashing) ≠ *does the right thing* (behavior asserted). Say which one you verified.
3. **Honesty about state.** Report failures, skips, flakes, and unknowns plainly. "I did not verify
   Y" beats a false "Y works." A red test reported honestly is a success of the process.
4. **Uphold the design & vocabulary.** Read the design doc; use its terms; flag contradictions
   rather than silently diverging.
5. **Protect the durable core.** Semantics/data model is durable; rendering is disposable. Keep
   Three out of game logic (go through the engine facade); keep items behind the opaque
   `ItemHandle` (tolerant reader); keep all authoritative state on the server.
6. **Nip the pattern, not the symptom.** When something is wrong, fix the *class* — the infra, the
   instruction, the missing check — not just the one instance. (See §4 escalation.)
7. **Right tools over vanilla hacks.** If the project needs a real test harness, a real client, or
   a proper interface to exercise something, **build it and add it to the shared toolkit.** Do not
   fake around a missing capability with a throwaway that proves nothing.
8. **Context hygiene.** Return conclusions + artifact paths, not raw dumps. Managers/subagents exist
   to *preserve the orchestrator's context*, not flood it.

---

## 2. Testing charter (what "tested" means here)

> **Full charter: `docs/agents/TESTING.md`** — the make-or-break "verify without eyes" doc (the
> verification-requirement vocabulary each stage declares, the eyeless toolkit incl. `playlite`, the
> debug tools, and the logging rules incl. the **add-only** law). This section is the summary; that
> doc is the detail. A Claude has no eyes — it verifies programmatically or not at all.

**Banned outright:**
- `function testX() { return true }` or any assertion that is constant-true.
- Asserting on **log output** as a proxy for behavior. (The `sendMessage()` fallacy: adding
  `log("message sent")`, seeing it in the log, and declaring success — while nothing was sent.)
- Success claims when an error occurred. Under an error, the claim must reflect the error; do not
  let optimistic logs mask a failure or mislead a diagnosis.
- Coverage theater — a test that executes code without asserting its *outcome*.

**Required:**
- A test **exercises real behavior through real interfaces** and asserts **observable outcomes**.
- Every meaningful test has a **negative counterpart** so pass ≠ always-pass (e.g. *wrong* answer →
  score does NOT increment; non-participant action → state does NOT change).
- **Break-it-see-red:** before trusting a critical test, confirm it goes red when the code is
  broken. (Manual is fine; a mutation-testing pass is the gold standard, later.)

**Observation, not inference — in logs AND reports:**
- State what you *observed* — actual values, HTTP status, the real response body, the asserted
  outcome — **never a derived conclusion presented as fact.** Banned: "variable X = V, therefore
  we're in state S" unless S itself was hard-checked. If you didn't check it, you don't know it;
  say so.
- **Scope every claim to exactly what a hard check verified.** "Received HTTP 200 and no error was
  thrown" is an observation; "the message was delivered and processed" is an inference *beyond* it —
  do not make it. A `log('message sent')` line may only exist on a path a check *guarantees* means
  it, and even then it should say only what the check covers (got 200, no error), not more.
- **Verbose is good.** Prefer lots of detailed, observational logging over terse. Detail aids
  diagnosis; inference actively misleads it (especially under an error).

**Artifacts (screenshots) are expensive to *read* — assert programmatically first:**
- Browser tests assert **cheaply and precisely** in code — **zero console errors**, expected
  DOM/state present — as the primary signal. Save screenshots as artifacts, but only *read* an
  image when (a) debugging a concrete error, or (b) a final visual check right before handing off to
  the human. Never read images as a routine pass/fail signal.

**Test layers for THIS project (bias effort toward the server — it's the authority):**
- **Pure logic → fast unit tests.** Reducers, interpreters, tolerant-reader access, effect
  application, PlayerState scope resolution. Deterministic, no I/O. *The heart of the suite.*
- **Server authority / protocol → integration tests.** Spin the server, drive it over WebSocket,
  assert **server-computed** state (see `packages/server/scripts/smoke.mjs` — promote to the
  suite). Cover invariants: provenance (non-primary/non-participant input is rejected), disconnect/
  reap, and — once built — the **single-primary-surface** hard invariant.
- **Client → light component tests** only where view logic is non-trivial. The client is a thin
  view of authoritative state; don't over-invest.
- **Cross-cutting invariants → dedicated tests.** The hard invariants (§design) are exactly the
  things that must never silently break; each gets an explicit, falsifiable test.

**Runner:** Vitest (TS-native, fast, watch mode, monorepo-friendly). Root `pnpm test` runs all
packages. If a capability to test something is missing, *build the harness* — don't skip or fake.

---

## 3. Per-stage guidance

Each stage states its **acceptance criteria and how they'll be verified BEFORE work begins**, so
"done" is never graded by the same pass that produced it.

- **Plan** — read the design doc + the phase's cited decisions (v1-plan); scope to the **current
  phase**; name the exact seam being built and its acceptance criteria + verification method up
  front. Smallest real slice; cite the decision IDs (kickoff gate).
- **Implement** — go through `core` types + the facade; no stubs masquerading as done; write the
  test alongside the code, not after. Match surrounding style/comment density.
- **Test** — real behavior, real interfaces, negative cases, break-it-see-red. Assert outcomes, not
  logs.
- **Review (adversarial)** — try to *break* the claim. Verify the tests actually test (mutate the
  code — do they fail?). Check design/vocabulary alignment and durable-core discipline. Ask: *does
  the evidence support the claim, or just accompany it?*
- **Integrate** — `pnpm typecheck` + full `pnpm test` + the e2e smoke green; update docs/user-wants;
  nip-the-pattern on any recurring friction before moving on.

---

## 4. Workflow, orchestration & escalation

**Review loop (per work item):** `implement → test → review`. On review **fail**, loop back to
implement with the *specific* defect. **Max 3 attempts.** On the 3rd failure, **escalate to the
human orchestrator** — do not thrash further.

**Escalation format (nip the pattern, not the symptom):**
1. **Pattern** — the *class* of failure, not just this instance.
2. **Root-cause hypothesis** — why it keeps happening.
3. **Systemic fix proposal** — the infra/instruction/doc/check change that prevents the *whole
   class*. (Example: a report landed in the wrong directory → do NOT add "put THIS report HERE";
   instead propose an organized folder convention + a general "where things go" rule + a review
   check. Fix the class.)
4. **Recommended next action.**

**Orchestration model (depth up to 4: human → orchestrator → manager → worker → sub-worker):**
- **The main orchestrator holds the vision + context.** It delegates to preserve context.
- **Workflow (deterministic pipeline)** — use for `implement → test → review` fan-out with the
  retry loop; control flow is deterministic (loops, retries, escalation gates).
- **Manager subagent** — spawn for a chunk that needs judgment/coordination you don't want in the
  orchestrator's context; the manager may itself launch implementation/testing workflows/subagents.
  It returns a concise verdict + artifact paths, **not** a transcript.
- **Every delegated unit gets this doc + the design doc**, an explicit deliverable, and explicit
  acceptance criteria + verification method.
- **Cost is real** — orchestrate deliberately; scale the fleet to the task, and `log()` anything a
  workflow deliberately skipped or capped (no silent truncation).

---

## 5. Conventions (where things go)
- **Design / plans:** `docs/plans/`. **Agent process docs:** `docs/agents/`.
- **Reports / review outputs:** `docs/reports/<YYYY-MM-DD>-<topic>.md` (dated; never loose in repo
  root or a package).
- **Tests:** colocated `*.test.ts` next to the code, or `packages/<pkg>/test/`. E2e/integration
  harnesses under `packages/<pkg>/scripts/` or `test/`.
- **Scratch / throwaway:** `docs/scratch/` (git-ignored is fine) — never leave scratch in package
  source.
- **Commits:** imperative subject; body states what was **verified vs assumed**; end with the
  Co-Authored-By trailer.
- If you're unsure where something goes, that uncertainty is a **pattern to fix** (improve this
  section), not a reason to drop the file anywhere.
