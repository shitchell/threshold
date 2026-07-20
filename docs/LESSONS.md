# threshold — Lessons → V1

What the POC taught us, and what it means for V1. This is the "lessons → V1 list" the POC charter's
exit criteria call for (`docs/archive/POC-CHARTER.md`). Companion to the `.gvp/` library (the *why* —
canonical; pre-GVP record archived at `docs/archive/DECISIONS.md`) and the design doc (the *spec*).

> **Framing:** the POC's job was to *de-risk the architecture cheaply* — and it did. All 13 core
> bets validated (tracker rows 1–13 ✅). The POC **code** is disposable; the **learning + the model
> + these docs** are what carry into V1. **V1 is a fresh build from scratch** that keeps the validated
> model and *selectively borrows* proven POC pieces only where they already fit the long-term vision.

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
- **Observation-not-inference caught the orchestrator itself, twice (concrete instances of the rule).**
  (1) The orchestrator asserted an *inference as fact* and wrongly labeled a real user decision a
  "hallucination" — a reminder that the rule binds the main agent, not just workers, and that
  "I don't remember deciding X" is not evidence X didn't happen. (2) A `grep` returning empty led the
  orchestrator to wrongly *doubt a sub-agent's report* before re-checking — an empty search is
  evidence about the *search*, not the claim; verify the search before disbelieving the observation.
  Both are exactly the failure `AGENTS.md §Observation-not-inference` warns about, lived in-session.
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

- **Engine perf spike (rows 14–15)** — **DONE** (results in the "Perf spike result" block below).
  Verdict: **engine choice (Three/WebGL2) is GO** — comfortable for the scoped vision, and even the
  ambitious-3D end is feasible with standard draw-call discipline. A real-GPU + shadows run is the
  only remaining polish before shipping a Minecraft-tier world (tracked as DEFERRALS DL7).
- **Ambitious-3D (Unturned/Minecraft-tier) engineering playbook — the *how*, when that game is built
  (DL7).** Three is a *renderer*, not an engine; a demanding-3D game brings, in code (all
  AI-authorable, no editor): **Rapier** (wasm physics + character controller — "the modern pick");
  **pointer-lock** for FPS input; an **imperative `useFrame` hot path** (mutate objects directly —
  do NOT render hundreds of moving entities as R3F components; R3F is for structure/UI); a
  **chunked/streamed world** (never one giant scene); **object pooling / zero per-frame allocations**
  (JS GC hitches are the enemy); **LOD + frustum culling**; **`InstancedMesh`/`BatchedMesh`** +
  **`three-mesh-bvh`**. The bottleneck is **draw calls, not polygons** — budget ~1k distinct draw
  calls/frame on floor HW, instance/batch everything repeated, minimize transparent surfaces (the #1
  cost). WebGPU raises the ceiling but is *headroom, not urgent* (WebGL2 beat it on floor HW here).
- **Unity / other client (row 16)** — the client-agnostic contract makes it *possible*; standing one
  up is V1+. Note: Unity is a *separate world* (own runtime/editor), NOT an in-page threshold
  renderer — the realistic in-page escape hatch is **Babylon/PlayCanvas** (JS beside React), not Unity
  (D33). Unity is weak for AI *authoring* (editor/prefab-centric); that's the deciding reason we stay
  on Three/R3F.
- **Flex points (not built):** teams/factions, a Realm clock, Game-level persistent world state,
  Server-scope PlayerState, Status stacking rules. (See `user-wants.md`.)

## 6. Transition recommendation

The POC met its exit criteria. **Decision (confirmed):** V1 is a **fresh build from scratch** that
carries forward the validated model + these docs. We **selectively borrow** the POC's `core` types,
`physics2d`, and the facade/interpreter patterns *only where we already know they fit the long-term
vision perfectly* — as references to lift, never verbatim-by-default; anything uncertain is rebuilt.
Do **not** grow the POC into V1 in place — the POC earned the right to be thrown away by teaching us
what's true.

Gate the V1 go/no-go (and any engine reconsideration) on the **perf spike result** below.

### Perf spike result (measured 2026-07-19)

Harness: `packages/web/perf/` (isolated; imperative Three; Playwright-measured FPS; re-runnable).
**Machine: Librem 14, integrated Intel UHD (CML GT2)** — treat as a **FLOOR**; a discrete GPU does
materially better. Numbers are cap-free "tight FPS" on the real iGPU via WebGL2 (headless chromium
needs Vulkan flags or it silently falls back to SwiftShader/CPU — a real gotcha the spike caught).

- **Instancing (worst case — all N entities *moving*, per-frame matrix re-upload):** ~60 FPS up to
  **~50k**; ~40 FPS at 100k; ~17 FPS at 250k. CPU-bound on the JS matrix rebuild as much as GPU —
  this is the genuine dynamic-entity ceiling.
- **Static world (props as one InstancedMesh + orbiting camera):** pinned at 60 across 1k–250k (one
  draw call, whole-object culling).
- **WebGPU:** ran but was *slower* than WebGL2 here and its backing adapter was **unverified** (likely
  a software/unoptimized path) — so there is **no reliable WebGPU number yet**.

**Honest caveats:** integrated Intel = floor; the "world" scene **understates** a real FPS world
(one InstancedMesh = one draw call; a real world has many distinct meshes/materials/draw-calls — the
true limiter is *draw calls*, not instance count — which this didn't model); WebGPU adapter unverified.

**What it tells us:**
- **For the actual threshold vision (breadth + modest FPS): huge headroom.** Even weak hardware
  renders far more dynamic entities than these games need → **engine choice (Three) is GREEN for V1.**
- **For a genuine Unturned/Minecraft-tier game: encouraging floor, but NOT fully de-risked.** Tens of
  thousands of moving instanced entities at 60 FPS on *weak* HW is a good sign, and static worlds via
  instancing are cheap — but draw-call diversity, a real character controller, chunk streaming, and a
  *real-GPU WebGPU* test are unmeasured. **Do a follow-up spike (on real hardware, modeling draw-call
  diversity) before committing to that specific ambition** — flagged, not a V1 blocker.

**Further analysis (from the spike agent) — sharpens the read:**
- The instancing scene's high-count cost was largely a **CPU JS matrix-rebuild** (it re-uploads *all*
  N every frame), not GPU. A real game only moves what actually moved (culling, sleeping bodies) — so
  the *practical* moving-entity ceiling is **higher** than the naive floor suggests.
- **Rendering is only ~30–60% of a real frame budget** (the rest is physics/AI/netcode/streaming) —
  so read the headroom accordingly, but even so the entity-count and batched-geometry axes came back
  comfortably green on floor-tier hardware.
- **WebGL2 beat WebGPU here at every count** → the WebGPU escape hatch (D33) is *headroom, not
  urgent*; WebGL2 is the reliable path for now.
**Draw-call / varied-world stress (3rd scene — the real Minecraft/Unturned-tier measurement):** N
*distinct* meshes = N draw calls, distinct materials, 5 geometries, ~20% transparent, 3 dynamic
lights, orbit camera. Floor Intel iGPU, WebGL2, cap-free:
- **~1,000 distinct draw calls = comfortable 60 FPS** (11.3ms); **~2,000 → below 60** (26.6ms);
  **~5,000 → below 30**. So the scenes bracket reality: *batched/instanced* geometry is cheap to
  ~100k; *distinct* draw calls run out at **~1,000 on floor hardware** (50–100× fewer).
- **Cost drivers (A/B at 1,000 objects):** **transparency was the #1 multiplier** (removing the ~20%
  transparent props ~halved frame time); the 3 dynamic lights ~halved it too; **shadows were NOT
  included** → real shadowed lighting is additional cost.

**Updated verdict — even a Minecraft/Unturned-tier world is feasible in Three/WebGL2**, IF you follow
the draw-call discipline those engines already use: budget **~1,000 distinct draw calls/frame** (on
*floor* HW; a discrete GPU buys much more), **instance/batch everything repeated** (terrain/props —
nearly free), and **minimize transparent surfaces** (the #1 killer). Caveats: this budget is 100%
rendering (a real game shares it with physics/AI/netcode); shadows unmeasured; WebGPU unverified.

**V1 go/no-go on the engine: GO — comfortably for the scoped vision, and even the ambitious-3D end is
feasible with standard draw-call discipline** (measured, not hoped). A real-GPU + shadows run is the
final polish before shipping a Minecraft-tier world, but the engine is not a blocker.

*(WebGPU note for V1: it's a **runtime feature-detect + WebGL2 fallback**, not a build-time fork —
`WebGPU.isAvailable()` + a real `requestAdapter()`, one codebase, prefer-WebGPU-when-present. But
"available ≠ faster" (driver-dependent). **Decided (D35):** runtime feature-detect
(prefer-WebGPU-when-present, WebGL2 fallback) **+** a `?renderer=`/settings override; the first-run
micro-benchmark auto-pick was declined.)*
