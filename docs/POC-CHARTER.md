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
