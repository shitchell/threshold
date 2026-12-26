# Planning session — 2026-07-27 (WORKING NOTES · NOT MERGED)

> ✅ **MERGED 2026-12-26.** Everything below was imported into the library by `.gvp/patches/2026-12-26-planning-merge.yaml` (decisions `v0:D37`–`D60`, requirements `project:U5`–`U7`, principles `project:P16`/`P17`, rule `project:R9`). The two pending patch files that lived beside this note were folded into that patch and removed. Kept as the record of the discussion; the library is canonical. Provisional ids below match the final ids (the vacated D46 slot was filled).

> **Status: pending.** Nothing here is applied to the canonical library or the design doc. This
> folder is the self-contained record of one fresh-planning discussion; it gets reviewed and merged
> **as a unit at the end** so the pieces land coherently instead of half-integrated.
>
> - `pending-patch.yaml` — the cairn patch (decisions), ready to `cairn import` at merge time.
> - Decision IDs `D37`–`D40` are **provisional** — re-check against the library's max ID at merge.
>
> **Merge discipline:** every new item below names the existing elements it extends or depends on, so
> the merge is a semantic fit-check, not a re-litigation.

---

## 1. NEW — needs merging

| # | Decision | Depends on / extends | Touches |
|---|---|---|---|
| **D40** | **Carried PlayerState is DORMANT unless a Game opts in.** Persistence and effect are *separate axes*: a Realm-scoped condition travels + persists unconditionally, but only *acts* where a Game opts in. Poison from a fantasy Game doesn't drain you in trivia — but you're still poisoned when you return. Mechanism stays abstract (nullify / ignore / transform **any** PlayerState element). | `project:P8` (games sovereign), `project:V2` (crossover), `v0:P14`, `project:V3` | **Closes DL13.** Design §9b TBD → resolution. Unblocks S2. *(Extended 2026-12-26 by `D41`.)* |
| **D37** | **Canonical metric value + per-Game translation.** Bounded metrics carry a canonical range (default `0.0–100.0`, declarable → signed ranges possible), translated by **ceiling ratio** (`(100/20)*2 = 10`). Unbounded metrics (gold/score/XP) have no ceiling, translate by a declared **rate** (default 1:1) — which doubles as a currency **exchange rate**. Full precision at rest; **rounding is display-only** (`ui.metrics.add(HEALTH, rounded)`). | `project:V4` (consistency), `project:P8`, `me:personal:V5` | Design §9b (new metric-model section). HUD/display layer (S3b). |
| **D38** | **Namespace ownership + write authority.** Declare **global** or **your own** namespace, *never* another Game's; **borrow anything**. Authority ⟂ scope: scope = how far it travels, write policy = who may change it. Global = writable by any declaring Game; namespaced = **owner-write by default**, openable. Closes the shared-currency farm exploit. Enforced at the **effect dispatcher** (single choke point — no Game writes state directly, `v0:R2`). Using a global metric is an **explicit manifest declaration**. | `v0:R2` (only server writes), `project:P2` (construction-enforced), `v0:R5` (never merge), `me:personal:P16` | **Effect dispatcher → S1a**, manifest validator (`v0:D17`), design §9b. |
| **D39** | **Durable, append-only metric registry; supersede — never mutate.** Registry is *not* derived at boot from loaded Games (uninstalling a Game would destroy a definition whose data + consumers survive). Games **contribute** to a persisted registry; orphaned values kept **dormant, never deleted**. Change buckets: cosmetic = free · game-local presentation (ceiling/rounding) = **free, no migration** (thanks to D37 normalization) · semantic/range = **new definition + superseded-by pointer**, consumers opt in. Version lives in the registry (**uuid + version**), *not* the reference name. | `me:personal:V5`, `v0:R3` (additive item extension — same rule), `project:V7`, `v0:D30` (persistence) | **Registry persistence → S1b.** Design §9b. |

### Added 2026-12-26 — talk-through of the unlogged 07-28 / 08-03 material
- **Condition activation = one policy chain (`D41`, in `pending-patch.yaml`).** Extends
  D40. Game declaration → Realm policy → default dormant. **v0:** the Realm may switch a condition to
  "active unless the Game opts out"; the Game keeps the last word. **Door open:** a binding level a Game
  cannot refuse ("a super powerful poison … which simply cannot be escaped by dodging into another
  game") — deferred, needs its own discussion (it cuts against `project:P8`).
- **PlayerState shape — CONFIRMED 2026-12-26 (user, "i think one playerstate makes sense"):** the two models from 08-03 collapse
  into one — a single store (D39's registry), *scope* as a per-metric attribute (D38), and the
  "actionable" state for a Room = the resolved view (Realm base + Game overlay). The hub is itself a
  Game, so "does poison act in the lobby?" is just the hub's own declaration.
- **Presentation cues (in discussion, not yet a decision).** Agreed so far: cues are presentation-only and
  never change state; each item owns its own cues (the gun owns `fire`, the target owns how it looks when
  hit), with the weapon able to add an overlay ("oh, yeah i can dig that"); files are found by directory
  convention, not listed in the definition; animation in v0 = a small data file + a per-engine code escape
  hatch ("sure, i can dig that"). Open: the resolution order between an item's concrete effect and a
  Game-defined descriptor, and how compatibility is validated. User's lean: "if the object provides some
  well-defined effect (not just a minimal phrasic descriptor) AND it is compatible with the game ... then
  we fall back to a descriptor the gme defines".
- **Gap found (representations):** design §9a / GLOSSARY list `representations` as a field of the ItemType
  definition; the user's 08-03 position is that art/audio are implicit from the item's directory. Also the
  fallback chain `mesh3d → sprite2d → glyph → emoji → name` is fixed mesh-first, with no way for a Game to
  prefer a flavor (an 8-bit Game wanting the sprite before the mesh).
- **USER REQUIREMENT (`pending-patch-project.yaml`, `?u_compat_default`):** *Everything shared is
  compatible by default; personalization comes second.* First drafted as a principle; user: "i would
  actually make it a requirement? not a principle. all games are compatible by default. personalization
  comes second, including opting-out of or refusing to handle certain things outside of the minimum core."
- **World-building primitive library (user, 2026-12-26).** A minimal library of things that show up across
  very different Games (flat trivia, chess, a 2D sidescroller, a 3D shooter), with common names ("wall")
  and materials/shaders. A Game overrides specific materials or mixes materials and shaders, so "a
  'concrete wall' in this game looks wildly different from another". Shared reactions come for free
  ("blowing a hole in a wall or setting soething on fire can kinda be shared for free; a game simply
  offers overrides"). Trivia example: "a black backgrounnd with cards, and you could even import those
  objets into a 3D world to get a trivia game where the cards / screen almost appear floating in midair
  and can be shot". Extends `v0:D23` (component library beyond items).
- **Art by folder convention + per-Game flavor preference — AGREED ("yes :)").** Replaces the
  `representations` field in the item definition; the existing fallback chain applies inside each flavor.
- **Every object has a real 3D representation, inherited from materials.** No glyph/label stand-in for a
  spatial scene — user: "i would still want it to have a defined texture, shade, etc... otherwise... how do
  you draw the thing floating in the middle of the street? a glyph? a label? that wouldn't look at all like
  a trivia card. it should have a 3d representation". Made cheap by inheritance — user: "we could say a
  card is made out of glass, then have glass as a separate material that we define how it breaks, etc...
  that way a card definition isn't difficult; it inherits. you do the hard work defining most of these
  things once in our materials, then things inherit". So reactions (break, burn) belong to the MATERIAL.
  The framework-supplied default satisfies the load rule ("yeah, i think so").
- **RESOLVED → provisional decisions D42–D45 (`pending-patch.yaml`):** D42 world-objects line (amends
  D28; trivia is a Three scene; user: "agreed, world objecs is a good line") · D43 materials inheritance ·
  D44 presentation cues · D45 asset folder convention + flavor preference.
- **USER REQUIREMENT (`pending-patch-project.yaml`, `?u_state_everywhere`):** PlayerState and inventory go
  everywhere, "even a text based game".
- **Merge checklist additions:** import `pending-patch-project.yaml` first; add the new requirement ids to
  D43/D44 (`?u_compat_default`) and D40 (`?u_state_everywhere`); verify on-demand rendering in R3F (D42
  assumes it); update design §8/§9a + GLOSSARY "Representation" for D42/D45; D28's quiz clause for D42.
- **Versioning (user aside, 2026-12-26):** both halves were promoted to the personal library the same day
  and are now inherited, not restated here — `code-common:CR3` (no backwards compatibility in v0) and
  `code-common:CR4` (semver: minor = feature, patch = bugfix, breaking = major from v1). Pin bumped to
  gvp-docs `a39b611`. Provisional D46 vacated.
- **Item dimensions (D47):** every item has W×L×H + mass; bulk = derived volume; Games/containers
  interpret. Dimensions default from the model's bounding box, mass from material density × volume
  ("yeah :D"). Stored in metres/kilograms.
- **Units layer (D48):** stored metric, one units layer, imperial/metric is a user setting. Third instance
  of "one canonical form, translate at the edge" (with D37 and the proposed personal principle below).
- **Metric types (D49):** a metric's declared type fixes what a Game may do to it; a Game USES a global
  metric, never redefines it; an unsupported manipulation = the Game does not load. To go beyond the type,
  compose (global `health` + own `healthAdditive`) or use `<namespace>:health`.
- **Load diagnostics in the UI (D50):** server load errors/warnings reach the player (first idea: a toast →
  a details page; form not settled).
- **Authoring note (not a decision):** "if you want to design your game with its own isolated health, use
  `<yourgame>:health`, not `health`" → goes in the game-authoring guidance.
- **RESOLVED → D51 (refines D38):** built-in globals (health) can only be USED, with their built-in type;
  a Game may define a non-built-in global, identified by name + type (`Wisdom(int)` and `Wisdom(bool)`
  coexist, no conflict); a same-name/different-type declaration is reported (missed sharing). Open detail
  (Claude's proposal, unconfirmed): "type" = whatever changes the stored meaning (kind + canonical range),
  not a Game's own ceiling or rounding — which lines up with D39's change buckets; and the check runs at
  server load as a warning through D50, not as a separate lint step.
- **Effect batching — RESOLVED → provisional D52–D55** (closes the first §3 open thread). User on the base
  rules: "those make sense to me"; on the refinements and the runaway rule: "looks good to me :)".
  - **D52** one action = one all-or-nothing batch across the Game's private state and shared state; a unit
    (action, or a tick under D55's option) and all its follow-ons finish before the next starts; timers and
    a Game's simulation step RAISE actions, each its own batch (a whole tick step is never one batch — found
    by Claude while recording: one failed pickup would stall the Game).
  - **D53** chain reactions = follow-on batches after commit, first come first served; a failed follow-on
    never undoes the original; a runaway chain (budget exceeded) undoes the whole unit, loudly.
  - **D54** not-applicable ≠ failed; failed undoes the action unless best-effort (per effect or per group —
    the group form is Claude's addition); outcomes always reported, presentation is the Game's.
  - **D55** arrival order by default; tick-start judging is a per-Game option. Built and proven by a
    test-only consumer in v0 = **Claude's call** (asked, not answered) under `personal:P17` / `v0:P14` and
    the `v0:D14` precedent; the user may still prefer seam-only.
- **D51 details accepted ("looks good to me :)"):** "type" = kind + canonical range (not a Game's ceiling or
  rounding); the missed-sharing check runs at server load as a warning via D50.
- **Merge checklist additions (S1a/S1b):** S1a chunk list + acceptance must cover D52–D55 (three outcomes per
  effect, best-effort groups, run-to-completion, follow-on budget + whole-unit abort, a tick-start test
  consumer) and D38's write-authority check; S1b owns per-tick action batching for D55 and the registry
  (D39). Undo must be cheap enough for many batches per tick at 30 Hz (record-and-reverse, not copy) —
  flag for the S1a plan. `v0:P10`'s "a Vital named `vitality`, never `health`" needs rewording now that
  `health` is a built-in metric (D51): `vitality` is the item-side affordance word, `health` the metric.
- **OPEN:** which metrics are built-in (Claude's suggestion: only `health`); how much recent progress may be
  lost if the server crashes (durability of Realm-scoped changes — an S1b question nobody has asked yet).
- **Still to talk through:** entering and leaving a Game (the two remaining §3 threads: PlayerState
  transitions + seat materialization); then the gap-review process items; then the two proposed personal
  principles.

### Proposed guiding elements — **awaiting human review** (guiding-element gate, `me:personal:P15`)
> ⚠ **ID note (2026-12-26):** `personal:P18`/`P19` below were provisional and are now TAKEN upstream
> (gvp-docs `f8bda99`: P18 = "Gates must earn their friction", P19 = "Favor low-effort,
> high-information signals"; the personal library runs to P22). Author these with pseudo-IDs
> (`?p_no_auto_reconcile`, `?p_canonical_repr`) and let `cairn import` number them.
- **`personal:P18` — Never auto-reconcile independently-valid truths.** When two values are each
  independently valid but disagree, never blend/average/silently auto-upgrade — that invents a truth
  nobody chose and corrupts both. Resolve explicitly: **select** (keep the other retrievable),
  **namespace** (never collide), or **version** (consumer opts in). *Test:* if you can't name a rule
  making one answer obviously correct, you don't have a merge — you have two things that must stay two.
  → generalizes `v0:R5` (which is scoped to player state). Drove **three** calls this session.
- **`personal:P19` — Cross-context values need a canonical representation; translate at the boundary.**
  One canonical form, each context translates at its own edge; canonical stays full-precision and
  lossless — rounding/formatting/rescaling are edge concerns, never applied to the stored truth.
  → the general form of D37; it's *why* D39's "most changes are free" falls out for nothing.

### Follow-ups this session created (not yet actioned)
- **D38's write-authority check belongs in S1a** (effect dispatcher) and **D39's registry in S1b** —
  *earlier than S2*. Stage chunk lists don't reflect this yet.
- Metric-model acceptance criteria aren't written for any stage.

---

## 2. RE-CONFIRMED — matches existing decisions, no action needed

Walked from scratch and independently landed on what's already recorded — useful evidence the model
holds up, and it means these need no merge.

| Topic | Confirmed | Existing |
|---|---|---|
| Single authoritative server; browsers the only clients; LAN vs internet only moves the process | ✅ | `v0:D2` |
| P2P / client-authority rejected (cheating, conflict resolution, "then what's an account for") | ✅ | `v0:D2` considered |
| Netcode = per-Game tiers; prediction/rollback deferred, not forced on every Game | ✅ | `v0:D27`, DL5 |
| Two sanctioned renderers: DOM (text/UI) + Three (anything spatial); 2D = ortho camera | ✅ | `v0:D6`, `v0:D28` |
| Crossover: items declare abstract affordances, **each Game interprets** (paintball vs real damage) | ✅ | `v0:D7`, `project:V2` |
| Unknown affordance/item → **degrade, never throw**; server-level unusable-handler chain, Games may prepend/replace | ✅ | `v0:D8`, `v0:D19`, `v0:P11` |
| Mandatory core-capability floor, else the Game doesn't load | ✅ | `v0:D17`/`v0:R6` |
| Per-Place refusal (dead door + reason placard), **not** whole-server refusal | ✅ | `v0:D17` |
| Sessions **never merge**; login *replaces* guest; keep both locally and *select* | ✅ | `v0:D13`/`v0:R5` |
| Guest play never removed (hard gate) | ✅ | `project:U1` |
| Inventory always travels + is queryable across Games (usability still per-Game) | ✅ | `v0:D15`/`v0:R4` |
| Games sovereign — may ignore everything else about the shared world | ✅ | `project:P8` |
| HUD always React/DOM, renderer-agnostic, themeable + opt-out-able per Game | ✅ | `v0:D28`, `v0:D23` |
| Engine-agnostic state on the server → any client (Unity) is a re-skin, not a logic rewrite | ✅ | `v0:D33`, DL8 |
| New engines = scoped per-game escape hatch, not a free-for-all | ✅ | `v0:P9`, `project:P14` |
| Item representation fallback chain (mesh → sprite → glyph → emoji → name) | ✅ | design §8 |

### Newly *stated* but consistent (candidates for a doc line, not new decisions)
- **Boot strictness is a config** — a broken Game shows a dead door by default; `strictBoot` hard-fails
  for dev/CI. (Fits `v0:D17` + `project:P11` quiet-by-default/loud-on-demand.)
- **Per-engine asset layout** — `items/<Item>/definition.json` + `items/<Item>/<flavor>/…` (e.g.
  `8-bit/sprite.png`, `unity/…`): one canonical definition, additive per-engine costumes. An engine
  that can't host the DOM HUD must build its own. (Fits `v0:D9`/`v0:R3` + the fallback chain.)
- **PlayerState = Realm base + Game overlay**, resolved for the HUD; HUD widgets bind to *either*
  PlayerState or (Game-private) RoomState. (Fits `v0:D15` scoping + `v0:D22`/`D23`.)

---

## 3. Open threads (not yet discussed this session)
- ~~Effect-batch atomicity — rollback boundary + `onZero` cascade ordering + can't-acquire handling.~~ → resolved 2026-12-26, D52–D55.
- PlayerState transition semantics — snapshot vs live reference on `inherit`; write-back on return.
- Seat materialization — default initial Room-scoped PlayerState on join.
- From the gap review: **DL14's trigger is soft**; **visual gate has no per-stage checklist**;
  planner workflow-misfit escalation is one-shot (deadlock risk).
