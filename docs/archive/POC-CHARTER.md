# threshold — POC Charter

**What this is:** the explicit purpose, scope, and exit criteria for the POC phase, so we neither
under-build ("basics won't stress the model") nor over-build ("accidentally build V1, then restart").
Companion to `docs/plans/2026-07-19-threshold-design.md` (the design) and `docs/DECISIONS.md`.

## Purpose

**A POC buys down risk cheaply — it converts "we think X works" into "we've *seen* X work or fail"
for the bets that are both *uncertain* and *expensive to be wrong about*.** It optimizes for
**learning, not coverage.** It is build-to-learn and **disposable**; the learning (and the docs)
survive, the code need not.

## Already validated — STOP building more of these

Two deliberately-dissimilar games proved the skeleton holds. Building a *third* similar game teaches
nothing new.
- `Server → Realm → Place → Room` hierarchy; server-authority; browser-only clients.
- Manifest-driven hub ("doors").
- Two render topologies (shared-screen turn-based **and** per-player-view real-time).
- The authoritative tick loop (netcode tier 2).
- Falsifiable testing discipline (unit + integration; break-it-see-red).

## Must still prove — the POC's remaining job

The novel, load-bearing, **unproven** bets (a wrong assumption here forces an architectural refactor):
1. **Crossover** — the `affordance → interpreter → effects-as-data → tolerant-reader` chain. The
   soul of the vision; we've built **none** of it yet.
2. **Component reuse** — does the model actually yield "~90% composition," or does each game
   reinvent? Our two games currently share almost no code.
3. **Engine facade** — can a game avoid Three while staying flexible? (The sidescroller uses R3F
   directly today.)

### The key experiment (do this next)

**One item, defined once, working in BOTH games with different interpretations.** E.g. Coin Dash's
coin grants points there; carried in the backpack into Trivia, it grants an extra guess. One slice
exercises ItemType/Instance/Handle + tolerant reader + affordance→interpreter→effect + RoomState
integration + cross-game backpack persistence *at once*. Clean ⇒ the core bet is validated; awkward
⇒ we learn it now, cheaply.

### Later de-risk (before V1, not now)

- **Engine perf spike** — render an Unturned/Minecraft-tier worst case in **Three + WebGPU** (N
  instanced entities + culling + a Rapier character controller; measure frame-time; optionally
  compare Babylon). Decides whether the demanding-3D extreme needs the escape hatch (Decision D33).
- **Forward-compat is designed, not proven** — the client-agnostic contract (D33) + scoped
  shared-state tree (D34) make a Unity/other client *possible*; actually standing one up is a V1+
  question, not a POC one.

## Validation tracker — what the POC tests + status

Legend: ✅ validated · 🏗️ in progress · ⬜ not started · ⏸️ deferred (before-V1, not now).
Keep this updated as things land.

| # | Bet / capability | How we know (test / experiment) | Status | Evidence |
|---|---|---|---|---|
| 1 | Hierarchy `Server→Realm→Place→Room` | two dissimilar Games run under one model | ✅ | trivia + sidescroller; integration tests |
| 2 | Server authority (only server mutates) | non-participant action is rejected | ✅ | integration provenance test |
| 3 | Manifest-driven hub | doors render from Manifests | ✅ | Playwright e2e (hub doors) |
| 4 | Shared-screen turn-based topology | trivia plays end-to-end | ✅ | trivia unit + integration + e2e |
| 5 | Per-player-view real-time + tick loop | a held player moves via the server tick | ✅ | sidescroller unit + integration tick test |
| 6 | 2D = orthographic Three render | canvas renders (non-zero size, real pixels) | ✅ | e2e canvas + pixel sample |
| 7 | Falsifiable testing discipline | break-it-see-red discriminates | ✅ | shown on trivia + sidescroller |
| 8 | Headless render verification | console-error + canvas assertions | ✅ | Playwright e2e (post React-19 fix) |
| 9 | **Crossover: affordance→interpreter→effect** | **same item, two Games, two effects** | ✅ | `crossover.test.ts` — coin → +guess (Trivia) / speed boost (Coin Dash) |
| 10 | Tolerant-reader degradation | unknown affordance → inert, no crash | ✅ | `crossover.test.ts` — a pebble is declined ([]) by both Games |
| 11 | Realm-scoped backpack persistence | an item survives a Place transition | ✅ | `crossover.test.ts` — coin carried Coin Dash → Trivia |
| 12 | Component reuse (composition) | a 3rd game reuses extracted parts | ✅ | Coin Rain reuses `physics2d` (all motion) + `OrthoWorld` (all rendering) + `useHeldKeys` (input); only its rules + a ~22-line snapshot→entities mapping are bespoke. Sidescroller stayed green after being refactored onto the shared parts. (Honest: game *rules* are bespoke by design; the *engine/mechanics/rendering* layers are ~fully reused.) |
| 13 | Engine facade (games avoid Three) | a game built without touching Three | ✅ | `OrthoWorld` is the ONLY web file importing Three (grep-verified); sidescroller + Coin Rain render 2D worlds from plain data; e2e asserts both canvases render with zero console errors |
| 14 | Scoped shared-state tree (D34) | a Realm-level value read by a Game | ⏸️ | deferred |
| 15 | Engine perf spike (Three) | Unturned/Minecraft-tier frame-time | ✅ (floor) | 3 scenes measured on integrated Intel (WebGL2): ~60 FPS to ~50k *moving* instanced entities; **~1,000 *distinct* draw calls** at 60 FPS (transparency = #1 cost); static/batched worlds ~free. **GREEN** for the scoped vision; ambitious-3D **feasible with draw-call discipline** (instance repeats, budget ~1k draw calls, minimize transparency). Real-GPU + shadows + WebGPU = polish, not a blocker. See `LESSONS.md`. |
| 16 | Forward-compat client (Unity) | a non-Three client reads state | ⏸️ | V1+ |

Rows 1–8 are the **skeleton** (done — stop building more of the same). Rows 9–11 are the **crossover
experiment** (the current payload). Rows 12–13 are the remaining POC bets. Rows 14–16 are deferred.

## What the POC can NOT tell us (don't chase these now)

- Whether it's **fun**.
- Whether it **scales** (many games / many players / many Realms).
- Production **perf / security**.
- Real cross-internet **netcode feel** (tier-3 prediction is deferred by design).

## Exit criteria → transition to V1

Transition when **all** hold:
1. The three bets above are **validated** (or refuted-and-redesigned with the new approach noted).
2. Further POC work would be "more of the same" (new games that don't teach new things).
3. We have a written **lessons → V1** list.

V1 may be a **rewrite** carrying the validated model + design + decisions forward. That's expected —
the POC code is disposable; do not force it into V1.

## Lessons learned (running log — feeds V1)

- **2026-07-19 — "Builds" ≠ "renders".** `vite build` passed on a client that white-screened at
  boot (R3F↔React version mismatch). *Systemic fix:* added headless browser testing (assert zero
  console errors + rendered state) to the suite — not a one-off version pin.
- **2026-07-19 — Check peer deps when adding a rendering lib.** `@react-three/fiber@9` / `drei@10`
  require React 19; the app was on React 18. *Systemic fix:* browser testing catches the runtime
  crash; also verify peer-dep compatibility when adding UI/render dependencies.
