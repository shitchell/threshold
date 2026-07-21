# threshold — Testing Charter (verify without eyes)

**The make-or-break doc.** Proper testing is what separates an AI-built framework that holds up
from one that rots. This charter is how a Claude **proves what it built actually works** — expands
`AGENTS.md §2` (the values/testing rules) with the *tools and requirements* that make verification
possible for an agent. Canonical guidance: `project:R5` (tests must be falsifiable), `project:V5`
(evidence/honesty), `project:P5` (right tools over vanilla hacks), `project:V9` (framework robustness).

## 1. The core problem: Claude has no eyes

A Claude builds UIs for humans-with-eyes but **cannot see the result**. Left to "check the app," it
will sign off on a blank canvas, an overflowing layout, a white screen — not out of dishonesty, but
because it's building for a modality it doesn't have. The entire strategy below exists to close that
gap: **provide every tool that lets an agent verify what it built, programmatically, without eyes.**
A screenshot is an *artifact for a final human glance*, **never** a pass/fail signal.

## 2. Verification requirements (each stage declares an array)

A build stage declares a **set** of verification requirements (`verification: [...]`). A stage's
workflow *fits* the stage **iff it has a harness satisfying every requirement in the array** — this
is the exact checklist the in-workflow planner runs (`EXECUTION.md`): a missing capability → propose
a workflow diff, kill the run, escalate to the supervisor.

| Requirement | The eyeless check | Difficulty |
|---|---|---|
| `unit-pure` | Pure-logic unit tests (reducers, interpreters, schema round-trips). Deterministic, no I/O. | baseline |
| `integration-ws` | Spin the **real** server, drive over WebSocket, assert **server-computed** state (never client-claimed). | easy |
| `persistence-restart` | Kill + restart the server; assert state survived. | easy |
| `multi-client` | ≥2 simulated clients; assert cross-client invariants (single-primary, provenance, no-merge). | medium |
| `crossover-integration` | The *same* item across two Games yields two different effects (the soul of the vision). | medium |
| **`render-canvas`** | Headless browser; assert the canvas **actually rendered** — non-zero size, **sampled real pixels** (not all-black), draw-call count `renderer.info.render.calls` > 0 and ~expected, named entities present in the scene graph. | **hardest** |
| **`dom-state`** | Headless browser; assert DOM/HUD structure + state present, **zero console errors**. | hard |
| **`layout-mobile`** | Concrete responsive assertions at a mobile viewport: `scrollWidth ≤ clientWidth` (no horizontal overflow), canvas fills its container. Never "looks nice." | hard |
| `visual-artifact` | Screenshot saved as an artifact **for a final human glance** — not the signal. | (human) |
| `human-playtest` | The one thing that needs eyes; explicit human handoff (S5 fun). | (human) |

**Universal law — `break-it-see-red` (applies to EVERY stage, not an array item):** before trusting
a critical test, **confirm it goes red when the code is broken.** A test that can't fail is not a
test (`project:R5`). This is the anti-motivated-reasoning gate — it kills "those failures are
probably unrelated, my fix worked." Adapted from the bugfix **dual-test / `BUG-{ID}`** pattern: pair
each critical assertion with a break-it confirmation whose failure names *exactly* what broke.

## 3. The eyeless-verification toolkit (right tools, not hacks — `project:P5`)

**Assert programmatically FIRST; look only as a last human glance.**

1. **`page.evaluate()` (client) — the most powerful eyeless tool.** Run *arbitrary* inspection JS in
   the live page and return the value: read client state, walk the Three scene graph, dump
   `renderer.info`, sample the canvas, inspect the DOM. It's "a breakpoint with a REPL that returns
   anything." Table-stakes in the Playwright harness.
2. **`inspect(label, {…})` snapshot helper (server + client) — the breakpoint you READ.** Instead of
   pausing to hover locals, dump a deep, labeled snapshot of the state-of-interest into the
   (filterable, add-only) log. For a text-native agent this often beats a stepper — the whole state
   at once, diffable across runs.
3. **Playwright tracing → trace viewer — post-hoc time-travel.** `context.tracing` records a DOM
   snapshot + network + console at every action; the `trace.zip` is inspectable after the fact.
   Turn it on for e2e.
4. **`playlite` — drop into the FAILED state (the slow-loop killer).** `npm i -g playlite`
   (`playwright-core`, Node 18+). When a Playwright test fails, leave the browser open and connect:
   `playlite launch/connect/eval/run`. The killer feature is **`--lib`**: author
   **`.playlite/libs/threshold.ts`** (a factory injecting the *same* client/scene helpers the tests
   use) + set `libs: ['threshold']` in `.playlite/config.ts`. Then `playlite run scripts/investigate.ts`
   drops the agent into the live failed state with the full app toolkit — no re-running minutes of
   setup per poke — and **whatever fix it finds pastes verbatim back into the Playwright test**
   (identical code, zero translation). This is the primary browser-debug escalation for
   `render-canvas` / `dom-state` / `layout-mobile`; **prefer it over a raw CDP stepper for anything
   in the browser.**
5. **Scripted CDP stepper (SERVER-side only, escalation).** For a gnarly *Node* bug that truly needs
   live stepping, drive `node --inspect` programmatically via the built-in `node:inspector` module
   (or a CDP client) — set a breakpoint, run to it, dump scope, continue. Scripted, not clicked;
   reserve for the rare case (`page.evaluate` + `inspect()` + playlite cover the vast majority).
   *Interactive GUI steppers are a poor fit for an eyeless agent — do not rely on them.*

## 4. Logging rules

Drawn from the bugfix `DESIGN_DECISIONS.md` (OBS/HYP) + `project:P11` (debug-loudness):

- **Observation, not inference.** State what you *observed* — the actual value, HTTP status, the
  asserted outcome — **never a derived conclusion presented as fact.** Banned: "X = V, therefore
  state S" unless S itself was hard-checked. Scope every claim to exactly what a hard check verified.
- **Logs are NEVER proof of behavior.** A log line proves a line executed, nothing more. To claim
  "X happened," observe X's *real effect* (state changed and read back), not a `log("done")`.
- **ADD-ONLY (hard build-phase law).** During the build we **only ever ADD** log/debug messages,
  **never remove** them — not even the reflexive "clean up the debug lines now that it works."
  Plentiful observational logging is a *feature*, not clutter (it's cheap: quiet by default,
  `project:P11`), and every line removed is a diagnosis tool thrown away mid-build. **Only**
  exception: a message that drastically hits performance *even when toggled off* — and even then,
  **defer the assessment until after the full build**, then decide case-by-case. More signal = less
  motivated reasoning; it compounds with break-it-see-red.
- **Verbose but filterable (`project:P11`).** Instrument plentifully; keep it **quiet by default,
  flippable to loud on demand** (prod flag / env var / log level). Scary/noisy output off for users,
  always crankable-up for diagnosis — losing the *option* to be loud is never acceptable.

## 5. Test layers (bias toward the server — it's the authority)

Unchanged from `AGENTS.md §2`, restated for completeness: **pure logic → fast unit tests** (the heart
of the suite); **server authority/protocol → integration tests** over WebSocket asserting
server-computed state; **client → light component + the eyeless browser harness above**; **hard
invariants → dedicated falsifiable tests** (single-primary, provenance, no-merge, guest-gate — the
things that must never silently break). If a capability to test something is missing, **build the
harness** (`project:P5`) — never skip or fake around it.
