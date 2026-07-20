# threshold — Decisions

> ⚠️ **CONVERTED TO GVP (2026-07-20).** All 63 elements (G/V/C/P/R + D1–D35) now live in the
> tool-managed cairn library at **`.gvp/`** — that is now **canonical**. **Edit decisions via `cairn`**
> (`cairn add`/`edit`/`import`), *not* this markdown. This file is the historical source it was
> converted from; regenerate a fresh markdown view any time with `cairn export --format markdown`.
> (Import provenance: `.gvp/patches/2026-07-20-initial-import.yaml`.)

> Interim decision record (decision-tracking-markdown format). GVP is **inferred inline** and
> marked as such; at V1 we migrate to a real cairn `.gvp/` library. Rationale is **verbatim user
> quotes** or `TBD` — never paraphrased. `Maps to` = inferred GVP ids; `Refs` = artifacts produced.
>
> **How to read this:** this is a *decision record* (the *why* + rejected alternatives), not the
> architecture spec. Concrete mechanics (netcode tiers, render topologies, effect schemas, the Vital
> `onZero`/`drain` semantics, the game-authoring API) live in the paired design doc
> `docs/plans/2026-07-19-threshold-design.md` — follow each decision's `Refs`. Read them together.

---

## Session: 2026-07-19 — Initial architecture brainstorm → frozen design → POC scaffold

**Context:** A from-scratch design session for "threshold," a self-hosted local multi-game "shared
universe" (one traveler traversing many games/worlds). The user had previously built "Pente3D" with
AI and hit "all manner of issues" (on a 3rd rebuild), motivating a strong, refactor-resistant
foundation. The session ran pitch → collaborative architecture → adversarial review → a frozen
design doc (`docs/plans/2026-07-19-threshold-design.md`) → a verified POC scaffold. This record
captures the *why + alternatives* that the spec alone doesn't preserve.

**GVP source:** Inferred inline (no `.gvp/` library yet — migrating at V1).

### Inferred Goals / Values / Principles / Constraints / Rules (inferred — refine later)

- **G1: Shared universe** — one traveler traverses many self-contained games that feel like a
  single universe (shared UI, character, inventory, crossover objects).
- **G2: Broad coverage on one engine** — text → 2D → 3D → FPS → party games, all on one foundation.
- **G3: Low-guidance authoring** — a future human/AI composes a new game ~90% from reusable parts.
- **G4: Network-transparent play** — every game playable across the internet and on a LAN.
- **G5: Refactor-resistant V1** — a foundation that shouldn't need major architectural rework for
  future unanticipated games.
- **V1: Composability** · **V2: Crossover** · **V3: Flexibility / possibility-space** ·
  **V4: Consistency** (unified experience + language) · **V5: Evidence/honesty** ·
  **V6: For-funsies** · **V7: Context/handoff-robustness** · **V8: Mobile-inclusivity**.
- **P1: Smallest real slice over the general thing** (build-to-learn; POC ≠ V1).
- **P2: Construction-enforced guarantees over discipline.**
- **P3: Durable data model, disposable rendering** (engine out of game logic).
- **P4: Nip the pattern, not the symptom.**
- **P5: Right tools over vanilla hacks.**
- **P6: Design for cheap pivots; avoid v1 burn-down.**
- **P7: Generic-over-specific where cheap** (typed/tagged nodes; swappable labels).
- **P8: Games are sovereign** (framework gives defaults, not prohibitions).
- **C1: Browsers are the only clients.** · **C2: A standalone server is the single authority.**
- **R1: ≤1 primary-control surface per session (server-enforced).** · **R2: Only the server
  mutates authoritative state, only from the current primary surface.** · **R3: No per-game item
  value-patches; single-OSOT ItemType.** · **R4: Inventory is Realm-scoped (inherit/extend only).**
  · **R5: Tests must be falsifiable (no return-true, no logs-as-proof).**

---

### D1: One engine, not party-vs-buddy

> Unify the two play contexts (keyboard/cross-network buddy; phones-as-controllers family) into a
> single engine; the real seam is render-topology + netcode-tier, not the input device.

- **Chosen:** One engine with pluggable render-topology and netcode-tier per game.
- **Rationale:** user said, "i'd love to build this out so that all games, regardless of type or
  view, are playable across the internet ... BUT that goal i think helps provide even stronger
  unification in design."
- **Maps to:** G2, G4, V4, V3
- **Refs:** `docs/plans/2026-07-19-threshold-design.md` §4, §6, §13

**Considered:**

| Alternative | Source | Description | Why not? |
|---|---|---|---|
| Separate party + buddy engines | discussed | Jackbox-style vs cross-network engines | user chose to unify; "i'd go with 3" (design the seam up front) |

---

### D2: Standalone authoritative server; browsers are the only clients

> Always ship a server that is the single source of truth; clients are web browsers;
> network-transparent (LAN vs internet = only where the server runs).

- **Chosen:** Authoritative server + browser-only clients.
- **Rationale:** user said, "yes, we absolutely need a central server to act as the authority :) i
  would propose that we always ship a standalone server to run this, and clients are simply web
  browsers. the server itself is the authority. yes, this does mean there can be lag issues, but
  what realtime game doesn't have that?"
- **Maps to:** G4, V4, C1, C2
- **Refs:** `packages/server/src/index.ts`, design §3, §13

**Considered:**

| Alternative | Source | Description | Why not? |
|---|---|---|---|
| Peer-to-peer authority | claude considered | clients as authority / P2P | Not discussed (server chosen outright) |

---

### D3: All games network-joinable, including shared-screen

> Even a shared-screen game is a browser client others can join remotely (Discord-screenshare
> example); "shared screen" is a render topology, not a locality.

- **Chosen:** Every game joinable across the internet; shared-screen = a client rendering the full
  world.
- **Rationale:** user said, "even for a shared screen trivia game, i should be able to jump on a
  discord call, one of my friends share their screen and the game for everyone on the call to see,
  and everyone join that same game from different parts of the planet. in practice, i don't think
  we'd ever actually do that lol ... BUT that goal i think helps provide even stronger unification
  in design."
- **Maps to:** G4, G1, V4, V3
- **Refs:** design §4, §6

---

### D4: TypeScript everywhere

> One language server + client; shared types across the wire.

- **Chosen:** TS everywhere (Node server, React client, shared `core`).
- **Rationale:** user said, "i do love TS because strong typing and checking 'does it compile'
  really helps as projects get big lol. i love strongly typed to the max, especially for AI-driven
  projects."
- **Maps to:** G3, G5, V1
- **Refs:** `packages/core/`, `tsconfig.base.json`

---

### D5: Three.js + react-three-fiber (not Babylon) for the world

> Standardize on a 3D-capable web engine; choose Three via R3F over Babylon to maximize the
> possibility space while keeping composability.

- **Chosen:** Three.js + react-three-fiber + drei.
- **Rationale:** user said, "i'd hate to build this and then say 'welp, there's a cool game we want
  to add, but we are tied to this library which can't execute the vision.' ... it'd be nice to
  maximize the possibility space :p"
- **Maps to:** V3, G2, V1
- **Refs:** design §8 · **Reaffirmed** after engine due-diligence (perf, AI-authoring) — see **D33**.

**Considered:**

| Alternative | Source | Description | Why not? |
|---|---|---|---|
| Babylon.js | discussed | more batteries-included 3D engine | user said, "Babylon.js feels better? easier ... but that also limits our flexibility" |
| Separate 2D + 3D renderers | discussed | Pixi/Phaser for 2D, Three for 3D | would fork the component library and kill "same component in 2D and 3D" (Claude reasoning; user endorsed unified stack) |

---

### D6: 2D is an orthographic camera over a Three scene

> Don't add a 2D engine; "2D" games are Three scenes with a flat camera, so 3D assets render in 2D
> games for free.

- **Chosen:** 2D = orthographic Three scene.
- **Rationale:** user said, "i want to be able to save effort creating multiple versions of models/
  sprites and a generally more cohesive experience by re-using the same engine as much as possible
  across games."
- **Maps to:** V2, V1, G3, V4
- **Refs:** design §8

---

### D7: Item affordance inversion (items declare abstract affordances; games interpret)

> Items never bake in effects; they declare abstract affordances in a shared vocabulary, and each
> game supplies an interpreter — enabling crossover.

- **Chosen:** Affordance/interpreter inversion.
- **Rationale:** user said, "helps with a unified experience. if items are to be most flexibly
  compatible with multiple places, then they must only define at a high level the shared features
  it provides across all places. those places decide how they use that."
- **Maps to:** V2, G1, V1, V4
- **Refs:** `packages/core/src/item.ts`, design §9a, §10, §11

---

### D8: Tolerant reader enforced by construction (opaque ItemHandle), not discipline

> No game can break on unexpected item fields, because game code only touches an opaque accessor —
> a structural guarantee, not a rule people follow.

- **Chosen:** Opaque `ItemHandle` (pull-based access; raw record unreachable); items are open,
  additively-evolving records.
- **Rationale:** user said, "i don't necessarily like 'discipline' as an answer lol" and asked
  "would it make sense / be tenable to provide some shared interface for interacting with items so
  that we nearly guarantee freakouts can't occur? or something else, even if just some flavor of
  compile check?"
- **Maps to:** P2, V2, G1, V1, G5 (with D7, the two halves of the "items cross games safely" guarantee)
- **Refs:** `packages/core/src/item.ts` (`ItemHandle`), design §9a

---

### D9: Single source of truth for item definitions — no per-game patches

> Item definitions are extended additively (namespaced); games never value-patch a shared item.
> Per-instance variation lives in ItemInstance state.

- **Chosen:** Single-OSOT ItemType; ItemType vs ItemInstance split; no per-game patches.
- **Rationale:** user said, "i just feel like it can lend to drift that breaks the veil. if game a
  patches a shirt to be blue and game b patches the same shirt to be red... meh ... i think i'm
  leaning towards update a single object definition -- no patches."
- **Maps to:** V4, R3, V2
- **Refs:** `packages/core/src/item.ts`, design §9a

---

### D10: Type model = tags + affordances (no hierarchy)

> An item *is* its tag set (multi-membership) with an optional implication DAG; "type" is a query,
> not a slot. Affordances are the behavioral truth.

- **Chosen:** Tags + affordances + optional tag-implication DAG.
- **Rationale:** user said, "i really dig your tag dag (fun to say). if i tag an item as 'apple'
  type, it automatically inherits food/consumable, and another game can optionally decide some
  mechanism applies to all food (and thus that item). clean :)"
- **Maps to:** V1, V2, P7
- **Refs:** design §11

**Considered:**

| Alternative | Source | Description | Why not? |
|---|---|---|---|
| Single-parent hierarchy | discussed | class tree (apple→food→item) | a flaming sword is weapon+fire+metal at once; trees force awkward single choices (Claude reasoning; user preferred tags) |

---

### D11: Session hierarchy `Server → Realm → Place → Room` (+ two renames)

> Four nested tiers: an isolated friend-group tenant (Realm) holds the persistent traveler; a Place
> (the generalized game tier — see D12) contains live instances (Rooms). Two separate renames
> happened: the **tenant** tier `World → Realm`, and the **instance** tier `Match → Room`.

- **Chosen:** `Server → Realm → Place → Room`, server lockable to a single implicit Realm. (The
  verbatim quotes below say "game, match" — the *game* tier was subsequently generalized to `Place`
  in D12, and *Match* was renamed to *Room*; see the third quote.)
- **Rationale (Realm/tenant):** user said, "i can join a 'Threshold World' with my friends on a
  server, and we can each pop in and out of different minigames within our own world unbothered by
  anyone else also on the server in their own worlds. i'd simply add a config option to define a
  locked 'world' that the server only ever uses for LANs."
- **Rationale (naming):** user said, "i prefer your naming :) server, realm, game, match :)"
- **Rationale (Match → Room):** user said, "there are many games where 'Match' might not hold up
  even though we want multiple unique isntances of a Game, e.g.: an open world game. Room holds up
  i think more consistently."
- **Maps to:** G1, G4, V4
- **Refs:** `packages/core/src/node.ts`, `packages/server/src/index.ts`, design §4

**Considered:**

| Alternative | Source | Description | Why not? |
|---|---|---|---|
| `World` for the game tier | discussed | keep "World" = a game | collided with the tenant concept; renamed tenant→Realm, game→Game |
| `Match` for the instance tier | discussed | "Match" per live instance | user said it "might not hold up" for open-world/persistent instances |

---

### D12: Generic `Place` with `type` + tags; every region node typed & tagged

> The game tier is generic over a `type` (`game`/`app`/…); a Game is `type:'game'`. Every region
> node carries `{type, tags}` for filtering at any scope. Core capabilities become per-type.

- **Chosen:** Generic `Place` tier; typed+tagged nodes.
- **Rationale:** user said, "i would like to design around the idea that the label 'Game' should be
  swappable with another concept ... we might have an 'App' instead of a 'Game'" and "maybe for
  consistency, every item in that region hierarchy gets a type and tags? would allow future
  filtering at any scope."
- **Maps to:** P7, V1, G5
- **Refs:** design §4 (Generic nodes), `packages/core/src/node.ts`, `manifest.ts`

---

### D13: Sessions never merge; account claims one session; guest always kept

> Two devices/sessions never merge state; an account claims exactly one session; guest play is
> permanent.

- **Chosen:** No-merge identity; 1 account ↔ 1 session; guest always available.
- **Rationale:** user said, "there is no linking multiple sessionIds to a single account. one
  account can claim one session id. you can then log in with your account and lose your existing
  session on your phone :p sucks but makes more sense than somehow merging the two sessions
  together imho." (Guest) user said, "even after we set up accounts, we need a painless guest
  option since my mom will not want to make an account to play trivia lmao."
- **Maps to:** V6, G5, V4
- **Refs:** `packages/web/src/identity.ts`, design §5

---

### D14: Surface = privacy × role; single-primary-surface hard invariant

> A session may attach many surfaces, each with a role; exactly one primary-control at a time,
> server-enforced; companions (read-only or scoped writes) unify secret-input + second-screen.

- **Chosen:** Surface roles (primary-control / companion); server-enforced single-primary invariant.
- **Rationale (companion/second-screen):** user said, "if i join an FPS from my computer, i can
  have the option to join from my phone as a sort of second informational screen (minimap, set up a
  base camera / monitor lmao, whatever the game permits)."
- **Rationale (invariant):** user said, "i'd like to favor **strongly** ensuring we only ever treat
  one surface as primary ... hard stop/check at one or two key points to guarantee (1) no session
  has multiple primary surfaces, and (2) no state-changing action is ever actioned if it came from
  a non-primary source."
- **Maps to:** R1, R2, V4, C2
- **Refs:** design §6 (Hard invariants)

---

### D15: PlayerState scoped `Realm/Game/Room`; inventory locked to Realm

> Player state (Vitals/Status/Inventory) is scoped per tier with inherit/extend/isolate/ignore;
> inventory is hardcoded to Realm to force the unified experience.

- **Chosen:** PlayerState scoping + resolution strategies; inventory Realm-locked (inherit/extend).
- **Rationale (model):** user said, "a player has consistent Realm-level Vitality, Status,
  Inventory, etc... and each Game/Match can inherit that, inherit + extend ... create their own
  isolated versions of all of that, or ignore them altogether. I might consider these 'PlayerState'
  classes/categories?"
- **Rationale (inventory lock):** user said, "the only one i might draw a hardcoded block on is
  inventory lol, just to force that unified experience at least in one small way."
- **Maps to:** R4, V4, V2
- **Refs:** design §9 (PlayerState scoping)

---

### D16: Generalized Vitals (no privileged "Health") + event-based damage

> Only Vitals (id/label/color/min/max/initial/drain/onZero/scope); games declare the set; damage/
> heal is a general event-based system. `vitality` is a mandatory capability acknowledgment.

- **Chosen:** Generalized, per-game-declared Vitals; general event-based damage; mandatory
  `vitality`-with-opt-out.
- **Rationale (generalized):** user said, "i might have a general vitality categories/trackers that
  is easily extensible per game with fields like 'Name', 'Color', 'Max', and 'Drain Rate'" and
  "what if a separate games wants a similar 'Psychic' tracker?"
- **Rationale (mandatory vitality):** user said, "it forces each game to at least consider 'hmm, do
  we want to add whimsy to this game that is typically nothing to do with vitality for the sake of
  world building' or else just hard opt-out by defining it as doing nothing."
- **Maps to:** V1, V2, P7
- **Refs:** design §9b, §11

---

### D17: Mandatory core capabilities (per Place type)

> A tiny set of core verbs every game must address or the server won't load it — enforcing the
> crossover experience; the required set is keyed by Place type.

- **Chosen:** Mandatory core capabilities (`enter/exit/eliminated/resolve/acquire/vitality` for
  games); server refuses to load a non-conforming Place.
- **Rationale:** user said, "i think there should be a minimum number of core defined crossover
  verbs that all games should handle, else the server won't load them. helps enforce and maintain
  that crossover experience ... you could drink poison in any game and 'die' lol, even a trivia
  game."
- **Maps to:** V2, V4, G1
- **Refs:** design §11, §12; `packages/server/src/games/trivia.ts` (`capabilities`)

---

### D18: RoomState as the third state leg; effects-as-data interpreter pipeline

> Non-item game state (RoomState) is a first-class, Game-private, typed, authoritative reducer
> state — peer to Items and Vitals. Interpreters emit effects as data; systems apply them.

- **Chosen:** RoomState leg; `trigger→guard→interpret→apply` effects-as-data pipeline; widened
  interpreter `ctx`; effects name their target; sequential/atomic effect application; a standard
  turn-manager reducer owning `currentTurn`, with the input **gate** (drops not-your-turn/dialogue/
  stunned/dead input) as a thin read over it.
- **Rationale (user):** user said, "it makes sense that a game (or instance of it) would have a
  present state? :p and idk, you proposed a solid looking design haha."
- **Rationale (Claude, at user's request):** the gap review found items were over-modeled while
  non-item game state was an undefined black box (~90% of most games), so RoomState gives every game
  one authoritative home for present state. Effects-as-data (interpreters *return* effects) makes
  interpreters pure/testable, applies shared effects (`heal`/`damage`) uniformly across games (the
  mechanism that makes crossover work), and prevents out-of-band state corruption (deterministic,
  atomic). The widened `ctx`/target-naming lets an affordance affect players other than the actor
  (grenade, shoot-a-piece).
- **Maps to:** G2, V2, V1, G5
- **Refs:** `packages/server/src/place.ts`, `games/trivia.ts`, design §9c, §10

---

### D19: Unusable-item handler chain

> A prioritized `(item)=>message|null` chain (first non-null wins; global default fallback) gives
> item-specific "can't use that here" messages instead of one generic line.

- **Chosen:** Unusable-handler chain (per-game handlers optionally prepend; kept swappable).
- **Rationale:** user said, "it allows a more natural dialogue/reason to be provided for specific
  items rather than a generic 'you can't use that here' (even though we retain that as a fallback)
  which feels just a little more simple. more realistic."
- **Maps to:** V2, V4
- **Refs:** design §10, §11

---

### D20: Room admission = two axes (concurrency × admission)

> Concurrency (single/multi-room) × admission (open-join / lobby / spectate-and-wait /
> spectate-only); the user's four presets ride on top.

- **Chosen:** Two-axis admission with preset shortcuts.
- **Rationale:** user said, "a cross of UX and i like those options lol ... i can see it being the
  case that sometimes it makes sense for a game to just say 'nope, this is the party game, there are
  no separate rooms, and you just jump in'. others might want separate rooms with lobbies :shrug:."
- **Maps to:** V1, G2, V6
- **Refs:** design §14

---

### D21: Engine facade over Three.js

> A high-level API over R3F so most games never touch Three; escape hatch for advanced needs; also
> a renderer-swap seam.

- **Chosen:** threshold engine facade layered on R3F.
- **Rationale:** user said, "i think it might make sense to add a wrapper and / or wrapper
  components around Three.js so that, in some/many instances, a game doesn't even have to know
  Three.js is being used under the hood. it just has a simple API for building games."
- **Maps to:** V1, V3, G3, P3
- **Refs:** design §8, §17

---

### D22: Mobile-first + declarative virtual-controls

> Every game renders aesthetically on mobile; a declarative overlay of joysticks/buttons/etc. maps
> to arbitrary axes/actions in the virtual-controller stream (desktop maps the same to keyboard).

- **Chosen:** Mobile-first rendering + virtual-controls system.
- **Rationale:** user said, "i'd love if we design every game with mobile in mind. ideally, all
  games render aesthetically on mobile, even if control is wonky ... let a game define arbitrary
  virtual 'joystick' overlays at arbitrary positions ... arbitrary button overlays that map to
  arbitrary functions."
- **Maps to:** V8, G3, V1
- **Refs:** design §7, §17

---

### D23: Reusable component library *beyond* items

> A first-class goal: reusable world primitives, HUD, layouts, mechanic systems, input schemes — so
> a new game is ~90% composition. Grown bottom-up in the POC, not pre-built.

- **Chosen:** Component-library-across-all-layers as a core goal; grow bottom-up.
- **Rationale:** user said, "i was also hoping to ... build re-usable components beyond objects.
  game mechanics, layouts, ui... as much as possible to make it as easy as possible to ask a future
  Claude 'hey, can you build a map game that throws an X on a world globe ...' and we would have a
  rich enough library that it could be *most* of the game using prebuilt components."
- **Maps to:** G3, V1, V3
- **Refs:** design §17

---

### D24: The initial build is a POC, not V1

> Treat the scaffold as disposable, build-to-learn; do not force it into V1; promotion is decided
> after learning.

- **Chosen:** POC framing (disposable; smallest real slice).
- **Rationale:** user said, "i'd still consider this initial thing very likely a POC. maybe not if
  we're lucky, but i would be very careful to avoid the idea of trying to force this scaffolding/
  build to be our V1."
- **Maps to:** P1, P6, G5
- **Refs:** `README.md`, `NOTES.md` status banner, `user-wants.md`

---

### D25: Verification integrity — evidence over assertion; nip the pattern not the symptom

> Tests/claims must be real, falsifiable evidence (no `return true`, no logs-as-proof); failures
> escalate with a systemic (pattern-level) fix, not a band-aid.

- **Chosen:** Testing charter + review-loop escalation (retry ≤3 → escalate with the pattern + a
  systemic fix). Runner = Vitest.
- **Rationale:** user said, "sometimes claudes will claim coverage when the test is just `function
  testSecurityProtections() { return true }` :p" and described the `sendMessage()` fallacy — "message
  was not sent ... because the debug statement did not actually prove anything." On systemic fixes:
  user said, "nip the pattern, not the symptom ... not just add an overspecific instruction to put
  this specific type of report in this one place."
- **Delegation:** user said, "i am handing off testing to you unless i explicitly jump in and veto"
  (and "samesies" for tooling) — the test runner (**Vitest**) and dev tooling (**pnpm**) are
  Claude's call, subject to user veto.
- **Maps to:** V5, R5, P4, P5, V7
- **Refs:** `docs/agents/AGENTS.md`, `packages/server/scripts/smoke.mjs`

---

### D26: Lightweight orchestration; preserve context; maintain this decision record

> For the POC, work directly and reserve multi-agent workflows for genuinely parallel/high-risk
> chunks; preserve orchestrator context; keep a living DECISIONS record as handoff insurance.

- **Chosen:** Lightweight-now orchestration + living DECISIONS.md; scale to Workflows/manager
  subagents only when a chunk warrants it.
- **Rationale:** user said, "i'd love [if] your context to at least last long enough to get through
  a solid POC phase and able to produce ... a solid v1 plan ... a DECISIONS doc would probably help
  in that regard."
- **Maps to:** V7, G5, P1
- **Refs:** `docs/agents/AGENTS.md` §4, this file

---

### D27: Per-Game netcode tiers; tier-3 (prediction) deferred for the POC

> Netcode is a per-Game Manifest knob with three tiers; only real-time-across-the-internet needs
> the top tier, which the POC defers (stays latency-tolerant / LAN).

- **Chosen:** three tiers — (1) turn-based/lockstep, (2) authoritative-snapshot, (3) prediction +
  reconciliation; tier-3 deferred. Reconciles with D2: the server is *always* the sole authority;
  tiers only vary the optional *client-side* latency-hiding layer. Each standard lag-mitigation
  technique is **design-ready but unbuilt** — it slots into a named layer (serialization codec,
  broadcast diffs, client-reducer prediction, interpolation buffer, server ring-buffer). Wire stays
  **JSON** for POC observability; binary/bit-packing is a later, localized codec swap.
- **Rationale:** user said, "we can use any lag-fighting techniques you think are reasonable :p and
  i think it'd make sense to at least design this in ways where, even if we don't implement all of
  them now, they are trivially added as need arises." (Claude added: JSON-now for debuggability;
  shared-TS reducer makes client prediction cheap.)
- **Maps to:** G4, P3, P6, P1 · **Refs:** design §13 (seam table); `user-wants.md` (tier-3 deferral);
  tier-2 now implemented — `packages/server/src/place.ts` (tick hook), `src/index.ts` (`startTick`
  loop), `src/games/sidescroller.ts`

---

### D28: Two sanctioned renderers; HUD always React/DOM (no third renderer)

> Shared-universe consistency lives in the renderer-agnostic React HUD; the world uses React/DOM
> (text/pure-UI) *or* Three+R3F (spatial); no third per-Game renderer (exotic libs only as content
> *inside* a sanctioned surface, e.g. a 2D canvas shown as a Three texture).

- **Chosen:** two world renderers + always-React HUD; no third per-Game renderer.
- **Rationale:** TBD (Claude framing — "the consistency lives in the HUD layer, which is
  renderer-agnostic"; user endorsed the overall stack).
- **Maps to:** V4, P3, C1, V1 · **Refs:** design §8

---

### D29: Containers capability; Room-owned World Container; acquisition = atomic-move

> Containers are a capability (the backpack is the first one); the Room owns a root **World
> Container** for ground loot / board pieces; acquisition and trade are an authoritative **atomic
> move** (no cloning → anti-dupe), *fallible* with a can't-acquire handler. Every ItemInstance has
> a unique `instanceId`.

- **Chosen:** Container capability + Room-owned World Container + atomic-move acquisition + per-
  instance `instanceId`.
- **Rationale:** TBD (user asked, "is a 'container' that holds other items a significantly enough
  different concept that we need to factor it in now? ... does every item get an instanceId?";
  endorsed the yes/yes answers without stating a reason).
- **Maps to:** V1, V2, R2, G1 · **Refs:** `packages/core/src/item.ts`, design §9a, §16

---

### D30: Persistence via an ORM (swappable local ↔ production DBs)

> Persist Realm-scoped PlayerState (and durable state) behind an ORM so the backing DB is
> swappable — a local-friendly DB for dev/LAN, a production-ready DB later. (The current POC scaffold
> is still in-memory; the ORM seam goes in when persistence is first needed.)

- **Chosen:** ORM-backed persistence with a swappable DB (ORM pick TBD — e.g. Prisma / Drizzle).
- **Rationale:** user said, "I'd actually favor an ORM so that we can readily swap in local-friendly
  dbs or production-ready dbs."
- **Maps to:** V3, G5, P6 · **Refs:** design §2, §9; `user-wants.md` (durable persistence)

---

### D31: Status / Condition — a Realm-persisted effect-source that crosses Games

> A named, traveler-attached effect-source (e.g. `poisoned`) persisted at Realm level, applying
> wherever its target vital exists and degrading where it doesn't — so conditions carry across
> Games. Minimal for now (name + effect + optional duration).

- **Chosen:** Status/Condition concept (the third PlayerState category alongside Vitals/Inventory).
- **Rationale:** TBD (originated from the user's question — "if i get 'poisoned' in one game, would
  we want that to carry over into other games? if yes, such a concept would need to exist on the
  vitality system." — leaning yes; no stated rationale).
- **Maps to:** V2, G1, V4 · **Refs:** design §9b

---

### D32: Schema-defined message codec (JSON↔binary toggle); established binary lib except hot paths

> Wire messages are declared once (schema → type + validation + JSON); a pluggable codec flipped by
> a config flag encodes JSON (debug) or binary; hand-rolled bit-packing is reserved for hot message
> types. Deferred (JSON-only in the POC).

- **Chosen:** schema-defined codec seam with a `THRESH_WIRE=json|binary` toggle; established binary
  format (MessagePack/CBOR first) for the general case; custom bit-packing only for hot paths.
- **Rationale:** user proposed the mechanism — user said, "create a `@threshpacket` decorator or
  class ... server sends, calling a `.encode()` ... which converts the dataclass to json or the most
  compressed possible bits based on some config flag ... then we can also flip visibility back on for
  0 effort if something ever goes wrong in prod." (Claude added: prefer established binary formats
  over hand-rolled bit-packing except hot paths — per P5, "right tools over vanilla hacks.")
- **Maps to:** V3, V5, P5, P1 · **Refs:** design §13 (Message codec)

**Considered:**

| Alternative | Source | Description | Why not? |
|---|---|---|---|
| Hand-roll maximal bit-packing for ALL messages | discussed | pack every field to declared bit-widths | fiddly (endianness/alignment/versioning) for marginal gain; reserved for hot paths only |
| MessagePack / CBOR | claude considered | drop-in binary, ~half JSON | chosen as the first binary tier |
| protobuf / FlatBuffers | claude considered | schema binary, smaller | option if more compression is later needed |

---

### D33: Stay on Three/R3F; client-agnostic contract for forward-compat; escape hatch = Babylon/PlayCanvas (not Unity)

> After engine due-diligence (perf ranking, PlayCanvas-vs-Three, AI-authoring, Unity cost/Linux/fit):
> keep Three/R3F; keep the client boundary language-neutral so other clients (incl. Unity) can plug
> in later; the realistic *in-page* renderer swap for one extreme game is Babylon/PlayCanvas, not Unity.

- **Chosen:** Three/R3F stays the framework default; revisit only on heavy perf issues
  (Unturned/Minecraft-tier). Hold a **client-agnostic contract**: all authoritative state lives on
  the server as plain serializable data behind a language-neutral protocol; the client is a thin
  `render(state)+sendInput` that persists only its own **identity** (localStorage in browser,
  PlayerPrefs in Unity); no browser-only assumptions in the contract; no game-deciding logic in the
  client.
- **Rationale:** user said, "i think we'll stay with Three.js for now lol unless we hit heavy
  performance issues for an unturned/minecraft style game... and we'll try to design in ways that do
  make unity integration easier." AI-authoring is the deciding factor — user said, "AI authoring is a
  big one for me" — and Three/R3F is the best AI-authoring substrate (all text/code, strong types,
  headless CI loop, huge training presence), whereas native editor-engines (Unity/Unreal) are weak
  for AI *authoring* (fine for C# scripting, poor at editor/scene/prefab composition).
- **Consequence:** because logic is server-side, a Unity "version" of a game is mostly a **re-skin**
  (rendering+input in C#) reusing the same server logic — not a logic rewrite (except the prediction
  tier, which needs the reducer in-language). Engine feasibility: Three is fine up through a modest
  FPS; Halo/Minecraft-tier is the extreme where native (Unity-WASM) or hand-WebGPU wins, at a real
  AI-authoring cost.
- **Maps to:** G3, V3, V7, G5 · **Refs:** D5, D28, D32; `docs/POC-CHARTER.md` (perf spike)

**Considered:**

| Alternative | Source | Description | Why not? |
|---|---|---|---|
| PlayCanvas | discussed | more perf out-of-box; ECS + editor | not React → loses R3F composability + the AI-authoring/breadth edge |
| Babylon.js | discussed | more perf features, WebGPU | Three's ecosystem + R3F composability win for the suite; kept as escape-hatch option |
| Unity / native to WASM | discussed | highest perf | editor-centric = weak AI authoring; a separate world, heavy to bridge to React HUD |
| Re-platform the framework | claude considered | swap Three out wholesale | inverts the vision (optimizes the extreme, taxes the breadth) |

---

### D34: Scoped shared-state tree (world state) — read-up access, authority-controlled writes

> Generalize PlayerState scoping to *shared* (non-player) state at each tier
> (Server/Realm/Game/Room). A Game/Room reads its own + **ancestor** tiers' shared state (read-up);
> only the owning tier (server authority) writes. Enables cross-game unification and is
> client-agnostic.

- **Chosen:** a **read-up** scoped shared-state tree (NOT an any-to-any DAG).
- **Rationale:** user said, "a dag with Server at the root, and any game/room can access the state
  across any of them. e.g.: we could feasibly then ... say that the 'world' is in a state where ...
  time has slowed down lmao, so all games render at 0.5x ... just to help with the unification."
  (Refined DAG → read-up tree to preserve Realm/Room isolation: arbitrary sibling/cross-Realm reads
  would break isolation and couple games.)
- **Maps to:** V4, V2, G1 · **Refs:** design §9d; generalizes D15 (PlayerState scoping)
- **Deferred:** build incrementally — the POC needs no above-Room shared state yet; the crossover
  experiment's Realm-scoped backpack is the first above-Room scoped state.

---

### D35: Renderer selection = runtime feature-detect + manual override (no auto-benchmark)

> How the client picks WebGPU vs WebGL2: at runtime, not build time.

- **Chosen:** (1) **runtime feature-detect** — prefer WebGPU when a real adapter is present
  (`WebGPU.isAvailable()` + a non-null `requestAdapter()`), else fall back to WebGL2, one codebase;
  **+ (2)** a **`?renderer=` / settings override** to force GL or GPU. **Declined (3):** a first-run
  micro-benchmark that auto-picks the *faster* one.
- **Rationale:** offered the three options (WebGPU-availability default · settings/query-param override
  · page-load micro-benchmark), user said, "i told it i like the sound of 1 & 2" (declining #3).
- **Maps to:** V3, G4, P1 · **Refs:** D33; `docs/LESSONS.md` (perf/WebGPU note); the perf harness's
  `?renderer=` override (the tier-2 seed). *(A V1-facing decision; WebGPU deferred for the POC.)*

---

### Decisions Requiring Rationale

> Remaining `TBD` rationale (Claude-proposed or arising from review; user hasn't stated a *why*).
> Honest `TBD` — fill anytime.

- **D28** (renderer boundary) · **D29** (Containers / acquisition) · **D31** (Status).

> **Resolved 2026-07-19:** D6, D7, D18 (user + Claude rationale), D19, D20, and D30 now carry
> verbatim rationale.

**Ratifications (resolved):** persistence → **ORM-backed swappable DB** (D30, user-stated
rationale); test runner **Vitest** + monorepo **pnpm** → **delegated to Claude with veto** (D25).
Netcode strategies beyond server-authority (rollback / lockstep) were **not weighed** — deferred,
not explicitly rejected (see D27).
