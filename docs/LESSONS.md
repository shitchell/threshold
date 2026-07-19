# threshold — Lessons → V1

What the POC taught us, and what it means for V1. This is the "lessons → V1 list" the POC charter's
exit criteria call for (`docs/POC-CHARTER.md`). Companion to `DECISIONS.md` (the *why*) and the
design doc (the *spec*).

> **Framing:** the POC's job was to *de-risk the architecture cheaply* — and it did. All 13 core
> bets validated (tracker rows 1–13 ✅). The POC **code** is disposable; the **learning + the model
> + these docs** are what carry into V1. V1 is likely a fresh build that keeps the validated model.

---

## 1. What held — carry into V1 unchanged

These bets were validated with falsifiable tests; V1 keeps them:

- **Server-authoritative + thin browser clients + plain-data wire.** Everything flows from this;
  it's also what makes the client-agnostic contract (Unity forward-compat, D33) real.
- **Hierarchy `Server → Realm → Place → Room`**, generic `Place` with `type`+`tags`.
- **Crossover model** — items declare abstract affordances; each Game interprets them into
  effects-as-data; the *same* item yields different effects in different Games. **This is the soul
  of the vision and it works.**
- **Tolerant reader by construction** (opaque `ItemHandle`) — a Game literally cannot choke on an
  unknown item field. Excellent; keep.
- **Realm-scoped PlayerState (backpack) persisting across Places.**
- **Netcode as a per-Place tier** (turn-based / snapshot / +prediction), with a per-Room server
  tick loop for real-time (tier 2). Held cleanly across shared-screen + per-player-view games.
- **Bottom-up component reuse** — a shared `physics2d` module reused by two games (the sidescroller
  refactored onto it, tests stayed green); an `OrthoWorld` facade so games render 2D from plain data
  without touching Three.
- **The testing/verification discipline** — real tests through real interfaces, negative cases,
  break-it-see-red, headless browser assertions (console-errors + canvas). This caught a real
  white-screen bug. Keep it as law.

## 2. Technical lessons

- **"Builds" ≠ "renders."** `vite build` passed on a client that white-screened at boot
  (`@react-three/fiber@9` needs React 19; app was on 18). *→ browser-level e2e testing is
  mandatory, not optional; check render-lib peer deps.* (Already fixed + guarded.)
- **The interpreter/effect pipeline is minimal in the POC** — effects are applied by re-entering
  the Game reducer with an `applyEffect` action, and the effect "vocabulary" is ad-hoc strings
  (`trivia:grantGuess`, `sidescroller:boost`). *→ V1 should formalize:* a real **effects-as-data
  dispatcher**, a **shared effect + stat vocabulary** with namespacing, and **schemas** (Zod) for
  items/effects/messages (which also generate cross-language types for a Unity client, D33/D32).
- **Manifest capabilities are `:no-op` strings** (`'vitality:no-op'`) with **no load-time
  validator** yet. *→ V1 wants a structured capability shape + the §12 validator that actually
  refuses a non-conforming Place (per-Place, disabled-door placard).*
- **No persistence** — backpack/PlayerState live in server memory. *→ V1 adds the ORM-backed
  swappable store (D30).*
- **`RoomState → backpack` "acquire" bridge is unbuilt** — the POC *grants* a coin on join rather
  than picking it up from Coin Dash gameplay. *→ V1 needs a general "a Game grants an item to a
  player" seam (a drained grants mailbox on RoomState, or an effect kind).*
- **The facade is 2D-only and minimal.** `OrthoWorld` proves the seam; V1 grows it: 3D worlds,
  reusable camera rigs, more world primitives, and the HUD-module system (nameplate/minimap/backpack
  as composable React overlays).
- **Client prediction (tier 3) is free-ish later** — the reducer is shared TS, so a client can
  re-run the exact server logic. Not needed until a real-time cross-network game feels bad.

## 3. Process lessons

- **Front-loaded design paid off but was long.** The heavy brainstorm → frozen design → decision
  record gave a coherent model that survived adversarial review with zero architectural rework. V1
  can move faster now the model is proven.
- **Subagents + independent verification worked well.** Delegating well-scoped chunks (sidescroller,
  React-19 fix + Playwright, engine facade) preserved orchestrator context; *always re-running the
  verification and reading the code before committing* caught nothing broken but kept trust honest.
- **Evidence-over-assertion is the load-bearing cultural rule.** Break-it-see-red repeatedly proved
  tests were falsifiable; observation-over-inference kept reports trustworthy. Non-negotiable for V1.
- **Right-sized orchestration.** Small/mechanical → direct or a single subagent; architectural →
  kept in the main context. Heavy multi-agent workflows were never needed at POC scale.

## 4. What to build differently / first in V1

Roughly in priority order:
1. **Schemas + formal effects pipeline** — Zod schemas for items/effects/messages; a real
   effects-as-data dispatcher; a curated shared effect + stat vocabulary (namespaced).
2. **Manifest validator** — structured capabilities + per-Place load-time validation.
3. **Persistence** — ORM (D30), so Realms/backpacks survive restarts.
4. **The acquire bridge** + a first pass at the **HUD-module system** (backpack, nameplate, etc.).
5. **Grow the component library** — 3D world primitives, camera rigs, more mechanic systems, input
   schemes (incl. the mobile virtual-controls overlay).
6. **Scoped shared-state tree (D34)** when a first cross-game shared value (e.g. a Realm clock)
   needs it.
7. **Netcode tier 3** only when a real-time cross-network game demands it.

## 5. Deferred / open (before-V1 or V1+)

- **Engine perf spike (rows 14–15)** — *in progress* (measuring Three+WebGPU on an Unturned/
  Minecraft-tier scene). **Results: PENDING — fold in when the spike lands.** This is the one item
  that could still change the engine story before V1 commitment.
- **Unity / other client (row 16)** — the client-agnostic contract makes it *possible*; standing one
  up is V1+.
- **Flex points (not built):** teams/factions, a Realm clock, Game-level persistent world state,
  Server-scope PlayerState, Status stacking rules. (See `user-wants.md`.)

## 6. Transition recommendation

The POC met its exit criteria. **Recommendation:** treat V1 as a **fresh build** that carries
forward the validated model + these docs, reusing the POC's `core` types, `physics2d`, and the
facade/interpreter patterns as *references*, not necessarily verbatim. Do **not** try to grow the
POC into V1 in place — the POC earned the right to be thrown away by teaching us what's true.

Gate the V1 go/no-go (and any engine reconsideration) on the **perf spike result** below.

### Perf spike result
_PENDING — a subagent is measuring; results will be appended here._
