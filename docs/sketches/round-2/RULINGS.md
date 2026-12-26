# Rulings on round 1 — binding for the round-2 surface

Made 2026-12-26 by Claude (the orchestrating session) while the owner was asleep. He had ended the
planning phase and asked for no more questions unless they *require* him, so each of the
synthesis's "questions for the owner" is settled here from what he has already decided, and
recorded as Claude's call. **One of them (R1) touches a requirement he decreed and is flagged for
his review.** Where a ruling differs from the synthesis's recommendation, it says so.

Ids are library elements (`cairn inspect <id> --no-registry`).

## The seven open questions

| # | Ruling | Grounds | vs. synthesis |
|---|---|---|---|
| R1 | **The core six may be answered by a declared piece.** A Game that declares a spine has addressed the six through it. The loader prints the six answers and the door shows them. A `core` block is written only to differ. It is a load error only when nothing declared answers one, or two pieces contradict. | `project:U4` says every Game must *address* each one, by handling it or declaring it a no-op, or be refused — a spine that states an answer for each is the Game addressing it, and "unaddressed → refused" still holds. `project:U5` (compatible by default, no work by the Game) and the owner's goal for this exercise ("dead simple ... especially if they have 0 customization") need it. **⚑ Owner review:** his words in July were about each Game being made to *consider* the six; printing them at load is the weaker form of that. | Same |
| R2 | **Health has two declared modes, shown on the door.** *Real*: the Game uses the traveler's one real health. *Borrowed*: the traveler starts at the Game's ceiling, items still heal, the HUD and door treat it as health, and nothing is written back. **Default by Room lifetime**: a Room that is kept forever → real; a Room that resolves (a match) → borrowed. Either can be stated. **No clamp on leaving** — respawn health is the Game's own rule. | Borrowed is `v0:D56`'s "its own Room-scoped metric, optionally seeded" made one word, so the apple, HUD and door warning keep working. The default is the owner-accepted rule of thumb in `v0:D57` (persistent worlds use the shared metric, match-based Games use their own). `project:P8` leaves respawn to the Game. | Differs: default is by Room lifetime, not by spine; the "leave with no more than you brought" clamp is dropped (a hidden reconcile on exit cuts against `v0:D56`, "nothing to write back") |
| R3 | **A carried item works wherever its conferral can apply, unasked.** `damage` and `vitality` have stock meanings (hurt / heal where health applies; strike a thing, whose material decides). Breaking is always an ordinary effect, so it shows in the action's effect list. A Game opts out with `refuse`. Where nothing can apply, the effect is "not applicable" and the player gets the can't-use message. | `project:U5`; `v0:D43` (materials react; the owner's trivia cards "can be shot"); `v0:D54` (not-applicable is harmless); `v0:D19` (can't-use messages). | Same |
| R4 | **Only declared data may create real items**: things placed in a world, loot tables, `lend` (taken back when the Room ends), `prize`. The door states what a traveler could gain. The Realm can cap what each Game may mint (a config value with a default). | `v0:D29` (moving never copies); the farm-exploit reasoning in `v0:D38`; `project:P2`; the owner's standing preference for config options. New decision, Claude's. | Same |
| R5 | **Text players get verbs above the controls** from the world kind (go to a named place, aim by name); a named shot uses the same hit resolution as a pointed one. No pause in a shared real-time Room. A clock allowance for text surfaces on step and turn timers is a Realm setting. | `project:U7`, and the owner's "even if a bit laggy because duh". | Same |
| R6 | **Build order**: `rounds` and the `text` world first (with the text client and a flat hub), then `turns` + `board`, then `sideView`, then the walkable `hall`; `firstPerson` and `arena` are typed now and built after v0's suite. | v0's suite is trivia, a party game, Pente and a sidescroller, plus the hub and trading (2026-07 plan); the text adventure joins because it carries the text client. The owner works at a terminal, so text-first is also his first playable. | Same order; adds the cut-off |
| R7 | **The shared screen is a surface of its own**: a stage owned by the Room that shows public state only. Each traveler's own surface is their primary. With no stage connected, each surface also shows the public view. | `v0:D14` already models a surface as privacy × role; the round-1 brief under-described it. | Same |

R7's last sentence was later refined: `docs/v0/ARCHITECTURE.md` section 2, item 4 makes the public view a setting of each surface, and replaces it.

## Disagreements (§4 of the synthesis)

Rows 1, 2, 3 are R1 and R3 above. The rest are accepted as recommended **except row 4**:

| Row | Ruling |
|---|---|
| 4 — units of health in rules | **Game units, not stored units.** A rule written inside a Game speaks that Game's own scale ("a spike costs 1 heart" in a 3-heart game); the framework translates to the stored 0–100 form at the Game's edge, and amounts conferred by items arrive already translated. This is the owner's own design and example in `v0:D37` ("if a gun does 2dmg in your game, that automatically translates to ..."), and `project:P17`. **Differs from the synthesis.** Consequence to design for: zero must mean zero — three one-heart hits at a ceiling of three must leave exactly nothing, so triggers compare after translation without float drift. |
| 5 — a value per player | A metric. `state` is per Room. |
| 6 — core rules | They add to the stock behaviour. |
| 7 — variants | `extend(base, patch)`; a theme is another patch. |
| 8–15 — names and shapes | As recommended. |

## Gaps (§7 of the synthesis)

Accepted as recommended, with these notes:

- **6, "every change is an effect"** — yes for authors. Effects must stay printable data (`v0:D54`: every outcome is reported), so prefer `fx.patch(obj)` and typed builders on state pieces; a recipe-function form, if kept, must print the change it made.
- **8, checks after the effects apply** — these are the follow-ons of `v0:D53`; keep them declared as data wherever possible (`v0:D46`).
- **12, a grant that cannot fit** — goes to a per-traveler Realm mailbox (a container), never dropped (`me:personal:V5`). `fx.must` and `fx.attempt` are the two explicit forms of `v0:D54`.
- **16, creatures and pieces** — things may carry metrics (health) and may confer (spikes: touch confers damage).
- **17, previews** — rules are pure, so a dry run is free; the door and the text client use it (`v0:D46`).
- **Teams** — typed in the surface; built when the first team Game is (they were a deferred flex point).

## Things the surface must not lose

The round-1 brief was a summary. These settled points are easy to drop and must survive:
`v0:D38`/`D51` (built-in metrics can only be used; Game-defined globals are name + type; own
metrics are namespaced), `v0:D40`/`D41`/`D58` (conditions are dormant unless the Game opts in; one
policy chain; clocks run only where they act), `v0:D45` (assets by folder, flavor preference),
`v0:D47`/`D48` (dimensions, mass, metric units through one layer), `v0:D50` (load problems shown to
players), `v0:D55` (arrival order by default; tick-start judging as a per-Game option).
