# Round 1 synthesis — what the framework should provide

Read: `BRIEF.md` and every file in the eight sketch folders under `docs/sketches/round-1/`. All eight folders are present with their five files; no sketch agent failed. Nothing was run.

- Paths below are relative to `docs/sketches/round-1/`. `NOTES.md (b)1` means section (b), item 1 of that file.
- Short game names: **trivia**, **pente** (`pente3d/`), **scroller** (`sidescroller/`), **survival**, **paintball**, **adventure** (`text-adventure/`), **party** (`party-prompt/`), **hub**.
- Line counts are the sketches' own hand counts of non-blank, non-comment lines.
- Every recommendation is Claude's, drawn from the sketches. The owner has decided none of it.

The goal, in the owner's words: "examine what they built, where there are shared pieces that can be extracted out or abstractions we can manage in the framework with the ultimate goal being to make the development of games as dead simple and easy as possible, especially if they have 0 customization and use all standard / built-in pieces."

## 1. Summary

- **Agreed shape.** A game is one plain object passed to one function and exported as the file's default, with one import. Rules are pure functions that return a list of effects. No plain version declares a control, a camera or a line of text-client code.
- **Agreed complaint.** All eight put the six mandatory core answers among their top three sources of boilerplate (six put it first): 52 of 339 plain lines, mostly "not applicable" or "the usual".
- **The biggest thing the framework must take over is the spine**: one thick built-in piece per kind of game (a world kind, a rounds-and-steps flow, or turns on a board) that brings drawing, camera, controls, HUD, text view, the actions it raises and the core answers. Every sketch says it is short only because it assumed one. The hub had none for trading and spent about 50 of its 93 lines on it.
- **Disagreements of substance** (names differ almost everywhere): whether a game reads an item by its verb or by what it confers (three sketches each), which unit health amounts are in, whether a per-player value is a metric or Room state, and whether the world reacts to a carried item when the game says nothing.
- **A hole in the model, found four times**: shared health is one real value, so a respawn is a free heal and a lost quiz is permanent harm.
- **Proposed**: 36 framework pieces (section 3) and one authoring surface (section 5). Written against it, plain trivia is 26 lines instead of 49.
- **A second round is needed.** Round 1 produced eight dialects. Nobody but its author has written a game against the merged surface. Round 2 should rewrite all eight games and add two the surface was not fitted to.

## 2. Size

**Plain versions run from 16 to 93 lines, 339 in total. About one line in six is a core answer that says nothing new; most of the other avoidable weight is plumbing that a built-in piece should own.**

| Game | Plain | Personalized | What the plain version still had to say |
|---|---|---|---|
| trivia | 49 | 11 (`extend`) | 15 phases and rules · 7 question data · 6 core · 5 scene · 5 import · 4 metrics · 7 name, surfaces, round count, brackets |
| pente | 33 | 42 standalone (2 changed + 9 added) | 9 `place` rule · 7 name, seats, turns, state · 6 core · 6 `shoot` meaning · 5 import and wrappers |
| scroller | 41 | 19 (`.with`) | 20 level data · 9 contact rules · 6 core · 3 import and wrapper · 2 manifest · 1 state |
| survival | 42 | 12 (`extend`) | 13 item meanings · 8 world · 8 core · 5 manifest and mode · 4 imports · 2 hunger and loot table · 1 conditions · 1 closing |
| paintball | 16 | 12 (`.with`) | 6 core · 4 world, teams, loaner · 3 import and wrappers · 2 door text · 1 item meaning |
| adventure | 40 | 51 standalone (4 changed + 11 added; about 17 as overrides) | 14 world · 8 core · 8 verb and item tables · 4 the one function · 6 other, including the health trigger |
| party | 25 | 23 (`.with`) | 9 the game (ask, vote, score, flow, megaphone) · 7 prompts · 6 core · 1 import · 2 not itemised |
| hub | 93 | 24 (`extend`) | about 50 trading · about 20 shell, core, scene, HUD · about 12 door-and-entry flow · 8 imports |

Source: section (a) of each `NOTES.md`.

**The irreducible minimum.** What no default can supply:

1. A name. Even that can fall back to the folder name (`text-adventure/WISHLIST.md`, `paintball/WISHLIST.md`).
2. The spine: which built-in shape the game has, and how many play.
3. Content: questions, prompts, a map, places, a loot table.
4. Each rule that is this game's own: what an answer, a touch, a placed stone or a conferred number means here.
5. How it ends, when the spine cannot imply it (pente's five in a row; scroller's everyone at the exit).
6. Whether health matters, for a world with bodies in it.

Paintball is nearest to this already. Take out its stock core answers and `timing` and about 11 lines remain (`paintball/plain.ts`).

**Still written, but could be defaulted away:**

| Written | Where | Lines | What replaces it |
|---|---|---|---|
| Stock core answers (`na`, `standard`, `'default'`, stock words) | all eight | about 40 of the 52 core lines | Inferred from the spine and printed at load |
| Imports of single effect names | trivia 5, survival 4, hub 8 | 17 | One `fx` namespace: 3 |
| `timing: 'ticked'` | survival, paintball, hub | 3 | Implied by the world kind, as scroller assumed |
| "Health at 0, eliminate" trigger | adventure | 1 | Implied by `vitality`, as trivia, scroller and survival assumed |
| `surfaces: sharedScreen()` | trivia | 1 | The default for a rounds game, as party assumed |
| Scene, answer plumbing, `solved` flag, early-end predicate | trivia | about 20 | A `poll` step that knows the right answer |
| Item mechanics inside meanings (spend a round, destroy what was eaten, `damage` written for `shoot` and again for `bite`) | survival | 6 of 13, by its own estimate (`survival/NOTES.md (e)2`) | Verbs own their mechanics; stock meanings for `damage` and `vitality` |
| A hand-rolled actor (`strike`, `state.troll`, the `damage` wiring) | adventure | about 6 | A creature with health (`text-adventure/NOTES.md (e)3`) |
| A two-party trade state machine | hub | about 50 | An `exchange` piece |
| Door, preview, confirm, travel | hub | about 12 | A `gameDoor` piece |
| A metric declared and then registered | paintball, hub (personalized) | 1 each | Inline `metrics` |

## 3. The shared pieces

**36 pieces. Ten were used by all eight sketches and seven by only one. A game that customizes nothing needs twelve of them plus one spine (rows 11, 24 or 32).**

"Used by" counts sketches that wrote it or said they relied on it. "Zero-custom" marks what a game with no customization cannot do without.

| # | Piece | Contract | Used by | Names and shapes the sketches gave it | Zero-custom |
|---|---|---|---|---|---|
| 1 | `game()` | One plain object in, a loadable Game out; the file's default export; one import; id from the folder name. | 8 | `game` (6), `defineGame` (scroller, hub). Label: `name` (6), `title` (paintball, party), plus `blurb` (paintball). | yes |
| 2 | Core answers | The six answers, each a stock word, options or a rule. | 8 | Top-level keys (trivia, pente, scroller, paintball, party) or a `core` block (survival, adventure, hub). `eliminate` (5) or `eliminated` (scroller, paintball, hub). Not applicable: `na`, `notApplicable`, `'n/a'`. The usual: `standard` (scroller, survival, party, hub), `'default'` (paintball), stock words such as `'seat'`, `'forfeit'`, `'anytime'` (pente, adventure), policy values `lobby()`, `leave`, `byScore` (trivia). | yes |
| 3 | Effects (`fx`) | Constructors that return one change as data. A rule returns a list; the server applies it all-or-nothing and each applied effect prints itself. | 8 | Bare imports (trivia, scroller, survival, paintball, party, hub), one `fx.` namespace (adventure), methods on state pieces and metric handles (pente `board.put`, paintball `armour.add`, hub `welcomed.set`). One change, many names: `hurt` or `damage`; `grant`, `award`, `change`, `add`; `apply` or `afflict`. Helpers: `raise`, `refuse()` (trivia), `once()` (adventure). | yes |
| 4 | Derived inputs | Every action gets a control, a tap target and a text command from what is already declared. | 8 (none wrote a control) | From `pick` on a piece (trivia), a `target` set (pente), the world's preset (scroller, survival, paintball, hub), text-world verbs (adventure), the step kind (party). Walk-then-act (hub). | yes |
| 5 | Default HUD | Inventory always; a module appears for whatever is declared (health, each game metric, score, round and clock, turn). `hud` restyles or re-lays it. | 8 rely; 5 wrote `hud` | Module to style name, `{ health: 'hearts' }` (trivia, scroller); module to options, `{ health: { label, count } }` (adventure); slot to modules (survival); a list, `[...defaultHud, notice(), panel()]` (hub). | yes |
| 6 | Stock refusals and failure messages | "Can't use that here", "not your turn", "no guesses left", "does not fit" are built from names; a game may reword. | 8 rely; 2 reworded | `refuse: { weapon: msg }` by tag (trivia), `refuse: { shoot: msg }` by verb (adventure), `messages: { cantUse, noExit, notHere }` (adventure). | yes |
| 7 | Rooms and joining | A player count and a join shape give lobby, seats, spectators, late join, rematch, host start and disconnect grace. | 8 | `seats: 2` (pente), `seats: { min, max }` (party), `players: [2, 4]` (scroller), `enter: lobby({ min })` (trivia), `enter: { before, during }` (paintball), `enter: { lobby, late, audience }` (party), `room: 'persistent'` (survival), nothing, meaning one open Room (adventure, hub). | yes |
| 8 | Door card and entry preview | The hub draws the door and the pre-entry text for this traveler: what matters here, what could be gained or lost, which carried items work, warnings. | 8 rely | Hub wrote it by hand with `door()` and `realm.preview()`; survival has the door dry-run `core.enter`; adventure has it read `triggers`; scroller has it count placed coins. | yes |
| 9 | Text client | View, command list and event lines generated from the declarations. | 8 | See section 6. | yes |
| 10 | Look and assets | A preferred look, and files found by folder convention with a fallback per asset. | 8 (7 only when personalized) | `look: '8-bit'` (scroller); `look: { card: {...} }`, meaning per-piece style (trivia); `theme: { look, materials, cues, hud }` (hub); folders `cues/`, `sounds/`, `assets/cues/`, `assets/sounds/`, `assets/effects/`, `assets/materials/`, `assets/holiday/`. | no |
| 11 | World kinds | A built-in world owns space, bodies, camera, controls, its text layout and the actions it raises. The game supplies content as data. | 7 (not party) | `world: { kind: 'side-view', map, legend }` (scroller); `view: 'first-person'` with `world: { size, scatter }` (survival); `world: 'arena'` (paintball); `world: text({ start, places, things })` (adventure); `scene: hall(pieces)` (hub); `state.board: grid(19, 19)` (pente); `rounds.scene` returning `sign` and `card` pieces (trivia). Raised actions: `touch`, `bonk`, `fall` (scroller), `places.<id>.enter` (adventure), a landed `shoot` (paintball, survival). `camera: 'orbit'` (pente only). | yes, as the spine |
| 12 | Item meanings (`interpret`) | A table saying what carried items mean here. Anything unlisted is refused with the stock message. | 7 (hub relies on the refusal only) | `interpret` (trivia, paintball, party), `uses` (survival, adventure), `affordances` (pente); scroller has no table and a `use(who, it, verb)` effect. Keyed by verb (pente, survival, paintball) or by conferral (trivia, adventure, party). Value: a rule (trivia, survival, paintball), `{ target, do }` (pente), `{ target, run }` or a stock `heal` (adventure), a handle `vote.weight` (party). | yes, its defaults |
| 13 | Cues | Shared sounds and visuals keyed by event; a game replaces one by name or by dropping in a file. | 7 (not adventure) | `{ wrong: { sound } }` (trivia), `{ jump: 'boing' }` (scroller), `{ resolve: { sound, effect, at } }` (pente), `{ impact: { visual, tint, lasts } }` (paintball), `cue({ sound, seconds, frames })` (party), inside `theme` (hub), a file `assets/cues/shoot.ogg` and no code (survival). | yes, its defaults |
| 14 | Outcomes (`resolve`) | Stock ways to end and report, with a results screen and rematch. | 6 (survival and hub never resolve) | `byScore` (trivia), `rankBy('score')` (party), a function returning `{ winner }` (pente), `{ when, outcome: { winners: 'everyone' } }` (scroller), `{ rounds: { bestOf, wonBy }, prize }` (paintball), `'shared'` with `fx.resolve('won')` (adventure). | yes |
| 15 | Derivation (`extend`) | A variant is the base plus a patch of the same shape. | 6 | `extend(base, patch)` (trivia, survival, hub), `base.with(patch)` (scroller, paintball, party). Pente and adventure wrote standalone copies. `also()` to append to a rule (trivia only). | no |
| 16 | Action and rule tables | Named actions with declared targets and guards, and a table saying what each raised action means. | 6 | `actions: { x: { target, do } }` (pente), `{ target, holding, run }` (adventure), `{ args, when, do }` (hub), `pick: [action, payload]` on a piece (trivia). Rule tables: `on.touch.coin` (scroller), `phases.ask.on.answer` (trivia), a step's `then` (party). | no |
| 17 | Materials | A piece names what it is made of and inherits look and reaction; a game may re-mix the look. | 6 (4 wrote it; paintball and survival rely on it) | `material: 'glass'` (trivia), `{ piece, of: 'brick' }` (scroller), `stones: ['marble', 'glass']` (pente). Re-mix: `materials: { marble: { from, look } }` (pente), `remix('stone', { looks })` (hub), `look.card.material.glass` (trivia). | no |
| 18 | Game metrics | Per-traveler numbers and flags with a type, scope, start, reset and visibility; each gets a HUD meter and a text line. | 5, plus pente's `score()` in state | Inline map (trivia, party); handle, then `metrics: [h]` (paintball, hub); handle only (survival). Types `budget`, `flag`, `int`. Options `range`, `scope`, `drift` (survival); `renew: 'round'` (trivia) or `resetEach: 'round'` (paintball). | no |
| 19 | Triggers and named predicates | Conditions written as data, so the door and the text client can print them. | 5 | `everyone(metric, value)` (trivia), `everyoneAt(zone)` (scroller), `during(metric, op, value, condition)` (survival), `wonBy: 'last-team-standing'` (paintball), `triggers: [{ metric, atMost, raise }]` (adventure). | no |
| 20 | Timers and durations | A clock on a step, a turn or a round, and a way to write a length of time. | 5 | `lasts: 20` (trivia), `seconds: 45` (party), `limit: '30s'` with `onTimeout` (pente), `timeLimit: '90s'` (paintball), `'10 min'`, `'1 day'` (survival). | no |
| 21 | Vitality scale | Health matters here, shown against the game's own ceiling; the health-zero trigger comes with it. | 4 use health; 3 set a ceiling | `vitality: 'health'` (scroller, adventure), `standard` (survival), `{ ceiling: 3 }` (trivia), `{ metric: 'health', ceiling }` (scroller, adventure). | no |
| 22 | Room state | The Room's private typed state, changed only by effects. | 4 (pente, scroller, adventure, hub) | A plain initial value (scroller, adventure, hub) or self-drawing state pieces (pente). Changed by `set(patch)` (scroller, adventure), `change(state, recipe)` (hub), builder methods (pente). | no |
| 23 | Items entering play | Data that says where real items come from. | 4 | `{ item: 'coin' }` in the map legend (scroller), `things.lantern.item` (adventure), loot tables under `holds` and `drops` (survival), `lend` and `resolve.prize` (paintball). Survival also assumes a Realm starting kit and stock container actions; adventure adds Room-only carried things (`take: true`). | no |
| 24 | Rounds and steps | Runs named steps in order a set number of times; owns the round counter, the reset, the late-join boundary and the clock. | 3 | `rounds: { count, scene, phases }` (trivia), `flow: rounds(3, { ...steps })` (party), `resolve.rounds: { bestOf, wonBy, timeLimit }` (paintball). | yes, as the spine |
| 25 | Conditions | A carried condition acts here only if the game opts in. | 3 | `conditions: ['poisoned']` (adventure), `['poisoned', during(...)]` (survival), `{ poisoned: { endsOn } }` (scroller). Given by `apply` (survival), `fx.afflict` (adventure), `use(who, it, 'consume')` (scroller). | no |
| 26 | Visibility and surfaces | Who sees what: a shared stage, each traveler's own surface, owner-only values, per-surface layouts. | 3 | `surfaces: sharedScreen()` and owner-only metrics (trivia); an implicit stage and sealed entries (party); `panel(view(state, who))` and `views: { phone }` (hub). | no |
| 27 | Messages | Text shown to a traveler, a place or the Room; never state. | 3 | `fx.say(text)` with `{you}` (adventure), `tell(who, text)` and `ask(who, { say, yes })` (hub), `cue(name, who)` carrying a text line (trivia). | no |
| 28 | Room lifetime | How long a Room, and a traveler's place in it, are kept. | 3 | `room: 'persistent'` (survival), `room: { keep: 'until-resolved' }` (adventure), one open Room that never ends (hub). Metric `scope: 'game'` (survival, hub). | no |
| 29 | Randomness as data | The server rolls; rules stay pure. | 2 | Loot `{ roll, of }` (survival), `draw(list)` (party). Scroller relies on a seeded tie-break it cannot see. | no |
| 30 | Creatures | A non-player actor with a traveler's health, affordances and elimination. | 1 used, 1 wished | `zombie` in `scatter` (survival). Adventure's troll is a bare number and asks for this (`text-adventure/NOTES.md (e)3`). | no |
| 31 | Step pieces | Ready-made steps: ask everyone privately, poll, reveal. | 1 (party) | `ask`, `poll`, `reveal`, with `accept`, `notOwn`, `weights`. Trivia built the same thing by hand from `scene`, `phases` and `pick`. | no |
| 32 | Turn manager | Only the seat on turn may act; an accepted act ends the turn. | 1 (pente) | `turns: 'alternate'`, `turns: { order, limit, onTimeout }`. Adventure chose not to use it (`text-adventure/NOTES.md (b)`). | yes, as the spine |
| 33 | Board kit | A grid that is state, drawing, tap targets and text at once, with line and ray queries. | 1 (pente) | `grid(w, h)`, `empty`, `heldBy`, `at`, `rays`, `hasLine`, `line`, `put`, `clear`, `destroy`. | no |
| 34 | Teams | Auto-balanced sides with colours, per-team outcomes and friendly fire. | 1 (paintball) | `teams: 2`, `teams: { friendlyFire }`, `traveler.team.colour`. | no |
| 35 | Hub powers | Read the game catalog, preview an entry, send a traveler through a door. | 1 (hub) | `needs`, `listed: false`, `world.realm.games`, `realm.preview()`, `travel()`, `door()`. Wished: one `gameDoor` piece (`hub/NOTES.md (e)1`). | no |
| 36 | Exchange | Two travelers offer, confirm and swap, all-or-nothing. | 1 (hub) | Hand-written in about 50 lines; wished as a built-in (`hub/NOTES.md (e)2`). | no |

## 4. Where the sketches disagree

**Fifteen places need one answer. Rows 1 to 6 change what a game means; the rest are names and shapes.**

| # | Problem | Options, and who chose them | What each costs | Recommendation |
|---|---|---|---|---|
| 1 | Saying the core six | (a) Six explicit keys (all eight wrote this). (b) Silence means "the usual" for enter, exit and acquire; vitality and resolve stay explicit (`sidescroller/NOTES.md (e)1`, `hub/NOTES.md (e)3`). (c) Infer from what is declared and print the result (`survival/NOTES.md (e)1`, `paintball/NOTES.md (e)`, `party-prompt/NOTES.md (e)1`). (d) A named profile, `kind: 'match'` or `core: party` (`pente3d/NOTES.md (e)`, `party-prompt/NOTES.md (e)1`). (e) One line, `na: [...]` (`trivia/NOTES.md (e)`). | (a) 6 to 8 lines a game. (b) Still two lines, and three hidden defaults. (c) The answers are invisible unless the loader prints them and the door shows them. (d) A second vocabulary of profile names. | (c), with the spine as the profile. A `core` block is written only to differ. Load error only where nothing declared answers, or two pieces contradict. |
| 2 | What a game keys an item on | By verb: pente `affordances.shoot`, survival `uses.shoot`, paintball `interpret.shoot`. By conferral: trivia `interpret.vitality`, adventure `uses.damage`, party `interpret.influence`. | Verb: each game restates item mechanics and repeats one meaning per verb (survival wrote the same line for `shoot` and `bite`, `survival/NOTES.md (b)2`); a new verb from another game does nothing. Conferral: cannot tell a gun from a sword without a second table and a precedence rule (`text-adventure/NOTES.md (b)2`). | Meaning by conferral. `refuse` by verb, tag or item id, checked first. Survival and adventure both ask for this (`survival/NOTES.md (e)2`, `text-adventure/NOTES.md (e)5`). |
| 3 | Who breaks things | The world reacts with no game rule: trivia (a pistol shatters a card), paintball (the material handles a shot on a wall). The game sends the blow: scroller `strike(it)`, pente `board.destroy(cell)` with the material supplying look and sound only. | First: state changes that no rule returned; a quiz gets its props shot. Second: a carried weapon does nothing anywhere until each game opts in. | One path. Breaking is always an effect; the stock meaning of `damage` returns it, so it works unasked and still appears in the action's effect list; `refuse` turns it off. Owner question 2. |
| 4 | Unit of health amounts in rules | Ceiling units: trivia `hurt(me, 1)`, scroller `damage(who, 1)`, adventure `fx.hurt(1)`. Stored 0 to 100: survival, and every conferred amount. | Ceiling units: changing the ceiling silently changes every number, so scroller and adventure restated rules that had not changed (`sidescroller/NOTES.md (b)4`, `text-adventure/NOTES.md (b)4`). Stored: one heart of three is written 34. | Stored units in rules. The ceiling is display and rounding only. |
| 5 | A value per player | A metric: trivia (no Room state at all), paintball, party's score. Room state: pente's `score()`, hub's `trading` record, party's vote weight. Scroller made its checkpoint team-wide because neither fitted (`sidescroller/NOTES.md (b)`). | A metric gets HUD, text line, triggers and reset for free but needs scope and visibility. State gets none of them. | Per traveler is a metric. `state` is per Room only. |
| 6 | Does a core rule replace or add? | Replace: scroller's and survival's `enter` place the traveler themselves. Add: hub's `enter` only works if spawning still happens (`hub/NOTES.md (b)2`). | Replace: a game can forget to spawn someone. Add: a game that wants no stock behaviour needs a way to say so. | Add. |
| 7 | Deriving a variant | `extend(base, patch)` (trivia, survival, hub); `base.with(patch)` (scroller, paintball, party); a standalone copy (pente, adventure). Functions: replaced (scroller, survival, paintball, party), appended with `also()` (trivia). | Replace-only made paintball restate its whole `shoot` rule to put armour in front (`paintball/NOTES.md (b)4`). A patch cannot reach a number inside a function (`text-adventure/NOTES.md (a)`). | `extend(base, patch)`, so a theme is just another patch. Objects merge by key; scalars, arrays and functions replace; `also()` appends. Keep rules in keyed tables. |
| 8 | Where rounds live | Top level, `rounds: { count, scene, phases }` (trivia); `flow: rounds(3, {...})` (party); under `resolve.rounds` (paintball). "Phase" or "step". | Under `resolve`, the word "round" is repeated in four keys (`paintball/NOTES.md (b)2`). | Top-level `rounds` with `steps`. |
| 9 | Writing a duration | Bare seconds: trivia `lasts: 20`, party `seconds: 45`. Strings: pente `'30s'`, survival `'10 min'`, paintball `'90s'`. | A bare number has no unit to check (`survival/NOTES.md (b)`). | Typed strings everywhere; the key is `lasts`. |
| 10 | Rule signature | Eight signatures. The actor is `me` (trivia, pente), `who` (scroller, hub), `actor` (survival), `by` (paintball), implicit (adventure). | An AI author guesses a different shape per table. | One context object. The actor is `who`; the thing acted on is `target`. |
| 11 | Changing Room state | Builder methods on state pieces (pente), `set(patch)` (scroller, adventure), `change(state, recipe)` (hub). | `set` also means "set a metric" in trivia and survival. | `fx.patch(obj)` and `fx.change(recipe)` for state; `fx.set(who, metric, value)` for metrics; pieces keep their own builders. |
| 12 | Declaring a metric | Inline map (trivia, party); handle, then register (paintball, hub); handle only (survival). Reset: `renew` (trivia) or `resetEach` (paintball). | Declaring twice is an easy miss (`paintball/NOTES.md (b)5`). | Inline map, read as `who.<name>`, reset with `renew`. |
| 13 | Player count | `seats` (pente, party), `players` (scroller), inside `enter` (trivia), `teams` (paintball). | None beyond the name. | `players`, with `teams` beside it. |
| 14 | Saying the game is ticked | Written `timing: 'ticked'` (survival, paintball, hub); implied by the world (scroller); unsaid, with timers and no ticks (trivia, party). | One line that the spine already knows. | Never written. |
| 15 | One word, two meanings | `grid`: a board (pente) or a card layout (hub). `ask`: a step for everyone (party) or a yes/no to one traveler (hub). `look`: an asset pack (scroller), a piece style (trivia), a place description (adventure). `world`: world data (four sketches) or the read-only snapshot argument (hub). | Collisions in the one import. | `board` and `cards`; `ask` (step) and `fx.ask` (effect); `look` for the pack only; `world` for data and `c.world` for the read side. |

## 5. Proposed authoring surface (v1)

**A game states a spine, its content and its own rules. Everything else has a default. The surface is one function, one patch function, about 30 optional keys, six worlds, three step pieces and one `fx` namespace.**

```ts
// 'threshold' — everything a game author can see.

// ── Entry points ─────────────────────────────────────────────────────────────
declare function game<S = {}>(def: GameDef<S>): Game<S>           // the file's default export; the game's id is its folder name
declare function extend<S>(base: Game<S>, patch: Patch<GameDef<S>>): Game<S>  // objects merge by key; scalars, arrays and functions replace
declare function also<S>(rule: Rule<S>): Rule<S>                  // in a patch: keep the base rule and append this one's effects

// ── The one object a game writes ─────────────────────────────────────────────
interface GameDef<S> {
  // Manifest — all optional
  name?: string                                    // door label; default: the folder name
  blurb?: string                                   // one sentence for the door and for `help`
  players?: number | [min: number, max: number]    // a single number means seats, and the rest watch; default [1, 8]
  teams?: number | { count: number; friendlyFire?: boolean }  // auto-balanced; outcomes are reported per team
  room?: { keep: 'until-empty' | 'until-resolved' | 'forever' }  // default follows the spine
  needs?: Power[]; listed?: boolean                // hub only: powers the Realm owner grants; no door of its own

  // Spine — at least one. Each brings drawing, camera, controls, HUD, text view, raised actions and core answers.
  world?: World                                    // sideView | firstPerson | arena | text | board | hall
  rounds?: Rounds<S>                               // everyone acts at once against a clock, step by step
  turns?: 'alternate' | { limit?: Duration; onTimeout?: 'pass' | 'forfeit' }  // one seat acts; an accepted act ends the turn

  // State
  state?: S                                        // per Room; the initial value fixes the type
  metrics?: Record<string, Metric>                 // per traveler; read as who.<name>; namespaced by the game id

  // Rules — every function is pure: context in, effects out
  actions?: Record<string, Action<S>>              // what a player may do
  on?: Record<string, Rule<S> | Record<string, Rule<S>>>  // what a raised action means; an inner key names the thing (touch.coin)
  interpret?: Record<string, Meaning<S>>           // what an item's conferral means here (damage, vitality, influence…)
  refuse?: Record<string, string>                  // verb, tag or item id → message; checked before `interpret`
  conditions?: Record<string, true | { endsOn?: string; while?: When }>  // carried conditions that act here; `while` makes a local one
  triggers?: Trigger[]                             // { metric, atMost | atLeast, raise }; "health ≤ 0 → eliminate" comes with vitality
  items?: { lend?: ItemId[]; prize?: ItemId }      // real items this game hands out, besides those placed in `world`
  features?: Feature[]                             // shared behaviours switched on here, e.g. exchange()

  // Core six — inferred from the spine and printed at load; written only to differ
  core?: Partial<Core<S>>

  // Presentation — all optional; none of it changes a rule
  look?: string                                    // preferred asset pack; falls back per asset
  hud?: HudPatch                                   // module → false | a named style ('hearts') | options; layout: slot → modules
  cues?: Record<string, string | Cue>              // event → a sound name, or { sound?, visual?, tint?, text?, seconds?, at? }
  materials?: Record<string, { from: string; look: string }>  // reacts like `from`, looks like `look`
  pieces?: Record<string, object>                  // piece kind → style options (card: { corners, font })
  messages?: Record<string, string>                // stock message key → wording
  camera?: string                                  // a named rig; the default comes from the world
  views?: Record<SurfaceKind, World>               // another layout of the same pieces for one kind of surface
}

interface Core<S> {
  enter: 'lobby' | 'seat' | 'anytime' | Rule<S>    // a Rule here adds effects to the stock behaviour; it does not replace it
  exit: 'leave' | 'forfeit' | Rule<S>
  eliminate: 'na' | 'spectate' | 'respawn' | 'out-until-next-round' | 'leave' | Rule<S>
  acquire: 'na' | 'inventory' | { limit: 'mass' | 'volume'; max: number }
  vitality: 'na' | 'health' | { ceiling?: number; borrowed?: boolean }  // `borrowed` waits on owner question 1
  resolve: 'na' | 'by-score' | { when: When; outcome: Outcome } | ((c: Ctx<S>) => Outcome | false)  // a function runs after every applied action
}

// ── What a rule is ───────────────────────────────────────────────────────────
interface Ctx<S> {
  who: Traveler                                    // whom the action is about; own metrics read as fields (who.guesses, who.team)
  target?: Thing                                   // what was picked, touched or aimed at: a traveler, creature, piece or cell
  item?: Item; amount?: number                     // for an item use: the item and the number it confers
  state: S                                         // Room state, read-only
  round?: { index: number; item: unknown }         // under `rounds`
  step?: { name: string; left: number }            // seconds left when the action arrived
  world: WorldView                                 // read-only queries: near(a, b), travelers, pieces; hub powers add realm.*
}
type Rule<S> = (c: Ctx<S>) => (Effect | false)[]   // falsy entries are dropped
interface Action<S> {
  target?: TargetKind | ((c: Ctx<S>) => Thing[])   // the legal targets: drives taps, highlights, refusal and the text command
  holding?: string                                 // an item or thing the actor must carry
  when?: (c: Ctx<S>) => boolean                    // hidden, and refused if sent, while false
  do: Rule<S>
}
type Meaning<S> = 'damage' | 'heal' | 'eliminate' | { metric: string } | Rule<S> | { target?: Action<S>['target']; do: Rule<S> }  // a stock word, a metric the conferral applies to, or a rule
type When = { text: string }                       // a named predicate the door and text client can print: everyone(), everyoneAt(), metricIs()
type Outcome = { winner?: Traveler; winners?: 'everyone' | Traveler[]; ranks?: Traveler[]; because?: string }
type Duration = `${number}${'s' | 'm' | 'h' | 'd'}`

// ── Built-in pieces ──────────────────────────────────────────────────────────
// Worlds: content is data; each world raises its own actions for `on`.
declare function sideView(o: { map: string[]; legend: Record<string, Cell>; avatar?: { airJumps?: number } }): World  // raises touch, bonk, fall
declare function firstPerson(o: { size: number; scatter: Record<string, Scatter> }): World  // raises item uses with an aimed target
declare function arena(layout?: string): World                                              // team bases and cover; raises the same
declare function text(o: { start: string; places: Record<string, Place>; things?: Record<string, ThingDef> }): World  // look, go, take, drop, examine
declare function board(w: number, h: number, o?: { stones?: string[] }): World & BoardQueries  // empty(), at(), rays(), hasLine(); put, clear, destroy return effects
declare function hall(pieces: Piece[], o?: object): World                                   // a walkable room; gameDoor(g) is a piece

// Rounds and steps.
interface Rounds<S> {
  count?: number; each?: unknown[]; bestOf?: number  // how many; `each` gives every round one entry, and step pieces read unset options from it
  wonBy?: 'last-team-standing'                       // how one round is won, when rounds are won and not scored
  timeLimit?: Duration
  steps?: Record<string, Step<S>>                    // run in order each round; the key is the step's id and default label
}
interface Step<S> { label?: string; lasts?: Duration; until?: When; on?: Record<string, Rule<S>>; interpret?: Record<string, Meaning<S>> }
declare function ask<S>(o?: Step<S> & { question?: string | Drawn; accept?: (text: string) => true | string }): Step<S>  // everyone answers privately; sealed until shown
declare function poll<S>(o?: Step<S> & { question?: string; choices?: string[] | Step<S>; right?: number; notOwn?: boolean; costs?: string; of?: string }): Step<S>  // everyone picks one; with `right` it raises right / wrong
declare function reveal<S>(o?: Step<S>): Step<S>     // shows the round's sealed results, and the right answer, on the shared screen
declare function draw<T>(list: T[]): Drawn           // randomness as data: the next entry of a server-shuffled copy, no repeats

// Metrics.
interface MetricOpts { start?: number; range?: [number, number]; scope?: 'room' | 'game' | 'realm'; renew?: 'round'; visible?: 'owner' | 'everyone'; drift?: { by: number; every: Duration } }
declare function int(o?: MetricOpts): Metric         // add, set, compare; clamps to its range
declare function budget(o?: MetricOpts): Metric      // an int whose spend fails at zero
declare function flag(o?: MetricOpts): Metric

// Effects: each returns data. The list a rule returns is applied all-or-nothing, and each applied effect prints itself.
declare const fx: {
  add(who: Traveler, metric: string, n: number): Effect; set(who: Traveler, metric: string, v: number | boolean): Effect
  hurt(target: Thing, n: number): Effect; heal(who: Traveler, n: number | 'full'): Effect  // stored 0–100 units; not applicable where vitality is 'na'
  eliminate(who: Traveler): Effect; resolve(outcome: Outcome | string): Effect
  give(who: Traveler, item: Item): Effect; move(item: Item, from: Traveler, to: Traveler): Effect; destroy(item: Item): Effect
  place(what: Traveler | Thing, where: string | Thing): Effect; remove(thing: Thing): Effect; strike(thing: Thing): Effect  // the thing's material decides
  patch(change: object): Effect; change(recipe: (draft: any) => void): Effect               // Room state
  afflict(who: Traveler, condition: string): Effect
  say(text: string, to?: Traveler): Effect; ask(who: Traveler, q: { say: string[]; yes: Effect[] }): Effect; cue(name: string, at?: Thing): Effect
  raise(action: string, payload?: object): Effect; refuse(message?: string): Effect
  must(e: Effect): Effect                            // "not applicable" counts as failed, so the whole action is undone
  attempt(e: Effect): Effect                         // best-effort: a failure here does not undo the rest
}
```

**What is defaulted.** The spine answers the core six; the loader prints the table and the door shows it.

| Spine | enter | exit | eliminate | acquire | vitality | resolve |
|---|---|---|---|---|---|---|
| `rounds` | Lobby until the `players` minimum; later arrivals watch, then join at the next round | Leave; score stays | n/a | n/a | n/a | By score when the rounds run out, or the `bestOf` winner |
| `turns` + `board` | Take a seat, otherwise watch | Forfeit | n/a | n/a | n/a | **Must be written** (the win rule) |
| `sideView`, `arena` | Lobby until the minimum, then drop in at spawn | Leave | Respawn at spawn | Inventory | **Must be written** | **Must be written** |
| `firstPerson` | Any time, where you stood before | Leave; position kept | Respawn | Inventory | **Must be written** | n/a while the Room is kept forever |
| `text` | Any time, at `start` | Leave; Room-only things stay | Sent back to the hub | Inventory | **Must be written** | When a rule returns `fx.resolve` |
| `hall` | Any time, at the entrance | Leave | n/a | Inventory | n/a | n/a |

Where a world and `rounds` are combined (paintball), `rounds` answers enter, eliminate (`'out-until-next-round'`) and resolve.

Also defaulted, with nothing written: controls and keys; camera; HUD modules for whatever is declared; cues; lobby, results and rematch screens; disconnect grace; stock refusals; the door card; the text view; whether the Room is ticked; stock meanings for `damage` and `vitality` wherever vitality applies.

**How each game maps onto it:**

| Game | Spine | What it still writes |
|---|---|---|
| trivia | `rounds` + `poll`, `reveal` | Questions; a `guesses` budget; what `right` scores; apple means one more guess |
| party | `rounds` + `ask`, `poll`, `reveal` | Prompts; how ballots score; `influence` means vote weight |
| pente | `turns` + `board(19, 19)` | The `place` rule; `damage` breaks one enemy stone; the win rule |
| scroller | `sideView` | Map and legend; `on.touch`, `on.bonk`, `on.fall`; `vitality`; respawn at the checkpoint; the exit rule |
| survival | `firstPerson` | Scatter and loot; `hunger`; conditions; what `vitality` means; arrival and death rules; `vitality: 'health'` |
| paintball | `arena` + `rounds` + `teams` | `lend`; `prize`; `damage` means eliminate; `vitality: 'na'` |
| adventure | `text` | Places and things; two actions; what `damage` hits; `vitality: 'health'` |
| hub | `hall` | `hall(realm.games.map(gameDoor))`; `features: [exchange()]`; `needs`; `listed: false` |

**Plain trivia against this surface:**

```ts
import { game, poll, reveal, budget, fx } from 'threshold'

const QUESTIONS = [
  { question: 'Which planet is closest to the sun?', choices: ['Venus', 'Mercury', 'Mars', 'Earth'], right: 1 },
  { question: 'How many legs does a spider have?', choices: ['Six', 'Eight', 'Ten', 'Twelve'], right: 1 },
  { question: 'What do bees make?', choices: ['Honey', 'Milk', 'Silk', 'Jam'], right: 0 },
  { question: 'Which ocean is the largest?', choices: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], right: 3 },
  { question: 'What do blue and yellow paint make?', choices: ['Purple', 'Orange', 'Green', 'Brown'], right: 2 },
]

export default game({
  name: 'Family Trivia',
  players: [2, 8],
  metrics: { guesses: budget({ start: 1, renew: 'round' }) },
  rounds: {
    each: QUESTIONS,
    steps: {
      ask: poll({
        lasts: '20s',
        of: 'glass',
        costs: 'guesses',
        on: { right: ({ who, step }) => [fx.add(who, 'score', Math.ceil(step.left))] },
        interpret: { vitality: ({ who }) => [fx.add(who, 'guesses', 1)] },
      }),
      reveal: reveal({ lasts: '5s' }),
    },
  },
})
```

**26 lines, down from 49** (same counting rule, by hand). Seven are the questions and one is the import, so the game itself is 18 lines against 37. Two functions remain, each one expression: what a right answer scores, and what an apple means.

Where the other 23 lines went, each a promise the framework would have to keep:

- Six core lines: inferred from `rounds`.
- `surfaces: sharedScreen()`: a rounds game shows public state on the stage and picks on each player's own surface.
- The scene mapper and `glow`: `poll` draws the question and one card per choice, made `of: 'glass'`; `reveal` marks the right one and can say so in text, which closes a gap the sketch admitted (`trivia/TEXT-PLAY.md`).
- The `answer` rule, the `solved` flag and `until: everyone('guesses', 0)`: a `poll` with `costs` and `right` spends one per pick, raises `right` or `wrong`, plays the cue of that name, and ends when nobody can still pick.
- The refusal when an apple is used too late: a step's `interpret` applies only to travelers who can still act in that step.
- Four import lines: `fx`.

The personalized version stays about as short as before. "A wrong answer costs a heart" becomes a new `on.wrong` rule merged into the step, with no `also()`, because `wrong` is now an event the base never handled.

## 6. Text client

**No sketch wrote a line that exists only for the text client. That holds only if every framework piece can print itself. The real-time games then need two things no game can declare: verbs above the controls, and a rule about time.**

What the eight `TEXT-PLAY.md` files say the game supplied by hand: content the browser shows too (questions, prompts, place descriptions, narration), paintball's `blurb`, hub's panel labels and two messages, and themed refusals in personalized versions.

**For a generic view and command list, the framework must provide:**

| Need | Seen in |
|---|---|
| Every effect prints itself: `score 0 -> 14`, "picked up coin", "places marble at J10", "It broke". | All eight transcripts are mostly applied effects read back. |
| Every spine has a text layout. | Scene list (trivia), lettered grid (pente), the author's own map characters plus a key (scroller), "you see" with distance and bearing (survival, paintball), place, things and exits (adventure), step header and waiting list (party), doors and people (hub). |
| Every HUD module has a one-line text form. | The status line in all eight. |
| Every cue has a text line. | Asked for by trivia, scroller, paintball and party; pente printed raw asset names. |
| Commands come from declared actions with declared targets and guards, and are listed only when possible. | `answer <0-3>` from `pick` (trivia); `place <empty point>` from `target` (pente); `attack troll` only where the troll is (adventure); `offer <item>` from `args` and `when` (hub); step id plus step kind (party). |
| Item commands come from the inventory crossed with `interpret`, with "usable here" and "no use here" stated before entry. | pente, survival, paintball, party, adventure. |
| Goals and end conditions are named predicates. | `GOAL everyone at exit (0 of 2)` (scroller). |
| Stock refusals carry a reason built from names. | "no guesses left" (trivia), "no 9mm round" (survival), "does not fit in Bo's backpack" (hub). |
| One visibility rule shared with the browser. | Sealed answers (party), owner-only metrics (trivia), the trade panel (hub). |
| A stream, not request and reply. | Other players' changes and clocks arrive between commands (trivia, survival, paintball, scroller). |
| The door card before entry. | scroller, survival, paintball, adventure, hub. |

Five optional slots close the gaps the transcripts admit: a `label` on a step (a step named `phase2` becomes a command named `phase2`, `party-prompt/TEXT-PLAY.md`); `because` on an outcome ("Winner: ash" with no reason, `pente3d/TEXT-PLAY.md`); a name for an effect that has a game meaning ("Removed" for a capture, same file); `blurb`; and a dry-run of pure rules, so the client can say what an action or an entry would do (`pente3d/TEXT-PLAY.md`, `survival/WISHLIST.md`).

**For an agent to keep up in the fast games:**

- **Verbs above the controls, owned by the world kind.** Survival and paintball already assumed them (`go chest`, `move to c1`); hub assumed walk-then-act. Scroller did not, and its agent fell into the first pit and was lapped: every line was a timing guess against a joystick (`sidescroller/TEXT-PLAY.md`). The world knows the map and the body's physics, so it can do the timing for "go to 15,1" or "jump to the ledge" (`sidescroller/NOTES.md (e)7`).
- **Aim by name.** `shoot zombie` turns and fires. It needs one fairness rule: survival notes that text aim never misses; paintball notes the client must decide whether a moving target is hit.
- **Names to point at.** Library layouts must name their pieces (`crate c1`), or `move to` has no object (`paintball/TEXT-PLAY.md`).
- **Commands that take time.** `wait 0.6`, several inputs on one line, held inputs released at the end of the line (scroller).
- **A timestamped event feed** between commands, limited to what the traveler could see (survival's `[event]`, paintball's `[1:15]`).
- **Hazards described before they hurt.** The key says `^ spikes` and not what they cost; the meat's risk is inside a function (scroller, survival). Needs rules as data, or pieces that confer.
- **A rule about time.** No pause in a shared Room (scroller); bitten while typing (survival); 16 of 30 seconds spent on `look` and `inventory` (pente); reply latency is part of the score (trivia). No game can fix this. Owner question 5.

**What stays game-specific:** content; themed refusals; the one sentence that says what a rule written as a function means; labels for a custom panel (hub's "You give" and "You get"); who-did-what lines for a hand-written state machine (hub: "Bo offers bandage" would need a message in each rule); descriptions that depend on state (adventure's troll reads the same at 60 and at 10).

## 7. Gaps in the model

**Twenty-two things in the brief were found missing, overlapping or contradictory by two or more sketches. The first eight are the ones that changed what authors wrote.**

| # | Gap | Found by | Recommended fix |
|---|---|---|---|
| 1 | "Silence is a load error" against "a game that customizes nothing should be nearly empty". | All eight, section (d) | Infer from the spine; print the six at load and on the door; error only when unanswered or contradictory. |
| 2 | Shared health is one real value. A respawn is a free heal; a casual loss is permanent; arriving hurt changes the game; an eliminated traveler is eliminated again at the next door. | trivia (d)5, scroller (b)2, survival (d), adventure (c), (d) | Let a game borrow health for the length of the Room. Owner question 1. |
| 3 | "Unlisted affordances do nothing" against "every shared thing works in every Game" against "materials react". | trivia (d)2, pente (d), scroller (d), paintball (d), party (d) | Stock meanings for common conferrals; one effect path for breaking; `refuse` to opt out. Owner question 2. |
| 4 | An affordance is "a verb plus what it confers". Which one a game keys on is unsaid. So is what a use spends, whether it uses the item up, and how often it may be used. | adventure (b)2, party (b)5, survival (c), pente (b)3, paintball (c) | Key on the conferral. Give an affordance `needs` and `spends`. Let a game set `once` (per step, round or Room) beside its meaning. |
| 5 | A Room-scoped metric and a per-player field of Room state are one value with two homes. | trivia (d)3, pente (d), scroller (d), party (d), adventure (d) | Per traveler is a metric; per Room is state. |
| 6 | Room state "plus the function that updates it" against "logic returns effects". | pente (d), scroller (d), hub (d); party (b)4 asks how the two meet | Every change is an effect. Drop the update function from the model. |
| 7 | Turn-based or ticked: a timed, everyone-at-once game is neither, and a round does not exist. | trivia (c), party (c), paintball (c), pente (d) | `rounds` with timed steps as a third shape; clocks belong to steps and turns. |
| 8 | Rules cannot see the result of their own effects. | trivia (b)3, pente (b)2 | Checks that run after the effects apply: `until`, `resolve.when`, a `resolve` function. |
| 9 | The ceiling translation is lossy: three hearts over 0 to 100 gives fractions, and three hits can leave 0.01. | trivia (d)5, scroller (d), adventure (b)4 | Stored units in rules; one stated rounding rule for display. |
| 10 | One fact, four statements: `vitality` the core answer, `vitality` the conferral, `health` the metric, the health-zero trigger. | trivia (d)4, (d)10, survival (d), adventure (d) | `vitality: 'health'` implies the trigger. Consider one word, `health`, for all of them. |
| 11 | Nothing says how a real item is created or destroyed. Level coins, the lantern, loot and trophies are taps. | scroller (c), survival (c), adventure (c), paintball (c) | Mint only from declared data; the door counts it; the Realm caps it. Owner question 4. |
| 12 | "Not applicable is harmless" against all-or-nothing: the loser of a race or a swap keeps the side effects, and a full backpack can undo the end of a match. | scroller (d), hub (d), survival (d), paintball (d) | `fx.must(effect)`; capacity judged on the end state; a grant that cannot fit goes to a Realm mailbox. |
| 13 | Triggers cover one traveler's metric. End conditions are about everyone, the world or Room state. | trivia (c), pente (d), scroller (d), survival (b)5, hub (c) | A small library of named predicates, usable in `until`, `resolve.when` and `conditions.while`. |
| 14 | "One primary surface that controls, plus companions" does not describe a TV nobody controls and a phone per player. | trivia (d)8, party (b)2; hub (d) adds per-surface layouts | A Room-owned stage surface for public state; each traveler's own surface is their primary. Owner question 7. |
| 15 | No vocabulary for who may see which state. | trivia (b)2, party (b)3, hub (b)5 | `visible` on metrics; sealed step results; the text client reads the same rule. |
| 16 | Travelers have health, conditions and affordances. Creatures, bosses and hazards have none. | survival (c), adventure (b)3, scroller (d) | Creatures and pieces may have health and may confer (`spikes`: touch confers damage). |
| 17 | A rule written as a function is invisible to the door and the text client. | pente (d), scroller and survival (`TEXT-PLAY.md`), paintball (b)3, party (`TEXT-PLAY.md`) | Stock words for common meanings; `because` on outcomes; `blurb`; a dry-run for previews. |
| 18 | Join policy and `enter`, disconnect policy and `exit`, outcome and `resolve` ask one question twice; one game needs two join policies. | pente (d), party (d), trivia (b)1, paintball (d) | `enter` is the join policy; lobby before and watch-then-join during both come from `rounds`. |
| 19 | Cues "never change state", but paint stays on a wall and a reveal is paced by its animation. Cues have no text form. A cue replaced by a file is invisible in the game file. | paintball (d), party (b), trivia (`TEXT-PLAY.md`), scroller (c), survival (d) | A cue gets `text` and `seconds`. A lasting mark is piece state, not a cue. The loader lists replaced cues. |
| 20 | Conditions: no clock in a turn-based Room, no rule for when one ends in a game, no local or round-length kind. | adventure (c), scroller (c), survival (d), paintball (d), party (d) | `conditions: { poisoned: { endsOn } }`; `while` for local ones; in a clockless Room a condition ticks once per action by its holder. |
| 21 | An agent can do everything a player can, but not as fast. | trivia (d)9, pente (d), scroller (b)1, survival (d), paintball (d) | Section 6. Owner question 5. |
| 22 | Pure rules cannot roll dice. | survival (c), party (c) | Randomness as data (`draw`, loot tables), rolled by the server. |

Also found by two or more, and smaller: teams, roles and seats are absent from the brief (paintball (c), party (c), pente (b)5); "eliminated" means out, out for a round, respawned or sent home (scroller (d), paintball (d), pente (d)).

## 8. Open questions for the owner

**Seven questions the sketches raise and cannot settle. Each changes the model in the brief, so each is the owner's call.**

| # | Question | Why the sketches cannot settle it | Recommendation |
|---|---|---|---|
| 1 | Is shared health real inside every game, or may a game borrow it? | Four sketches hit it from different sides and none found a short, honest fix (`sidescroller/NOTES.md (b)2`, `survival/NOTES.md (d)`, `trivia/NOTES.md (d)5`, `text-adventure/NOTES.md (c)`). The brief's answer, "declare your own metric", detaches the apple, the HUD and the door warning. | Two declared modes, both shown on the door. Real: what happens here follows you (survival). Borrowed: you start at the game's ceiling, items still heal, nothing is written back. Borrowed is the default for `rounds` and `turns` games. In real mode a traveler leaves with no more than they brought unless an item gave it (`sidescroller/NOTES.md (e)2`). |
| 2 | Does a carried item affect a game that says nothing about it? | The brief says both "do nothing" and "works in every Game". Trivia and paintball read it one way, pente and scroller the other. | Yes, for the common conferrals: `damage` and `vitality` get stock meanings wherever they can apply, and breaking goes through the ordinary effect path. A game opts out with one `refuse` line. |
| 3 | May silence answer the core six? | "Silence is a load error" is rule 3 of the brief. All eight asked for relief; they disagree on the mechanism. | Yes, when a declared piece answers. The loader prints the six and the door shows them. A load error remains where nothing answers or two pieces contradict. |
| 4 | Who may create real items, and how many? | "Nothing is ever copied" covers moving, not creating. Scroller's coins, adventure's lantern, survival's loot and paintball's trophy are each an endless tap. | Only declared data may mint (placed items, loot tables, `lend`, `prize`). The door states what could be gained. The Realm owner sets a cap per Game. |
| 5 | What is fair for a text-client player against a clock? | Rule 6 holds on paper in five sketches and fails in practice. No game can fix it. | World kinds supply verbs above the controls. The Realm sets a clock allowance for text surfaces on step and turn timers. No pause in a shared real-time Room. A named shot uses the same hit resolution as a pointed one. |
| 6 | Which spines are built first, and how thick may they be? | Every sketch is short because its spine is thick, and the thickest (`firstPerson`, `arena`, `sideView`) hide the most unbuilt framework (`survival/NOTES.md (b)3`, `sidescroller/NOTES.md (a)`). | `rounds` with step pieces, and `text`, first: three games, and the whole text client. Then `turns` with `board`. Then `sideView`. `firstPerson` and `arena` after those. |
| 7 | Is the shared TV a surface of its own? | The brief's "one primary that controls, plus companions" does not fit a TV with eight phones. Trivia and party both assumed something else and wrote nothing. | Yes: a stage surface owned by the Room that shows public state only. Each traveler's own surface is their primary. With no stage connected, each surface also shows the public view. |

## 9. Recommendation for round 2

**Yes: rewrite all eight games against the section 5 surface, add two games it was not fitted to, and measure with one script instead of hand counts.**

Why a second round. Section 5 is one author's merge of eight dialects. Its claim, that a plain game is a spine plus content plus its own rules, has been tried on one game, by the person who designed the surface. Round 1 folders average about 29 KB (roughly 7k tokens) each, so ten folders are cheap next to building a spine that turns out to be the wrong shape.

**Which games.**

- All eight again, so the numbers compare.
- A hidden-hand card game. It needs private state that does not come from `ask`, which party says it would not know how to write (`party-prompt/NOTES.md (b)3`).
- One real-time game of a new shape, such as a top-down race. It tests whether world kinds generalize or every game needs its own.
- Two agents each, working apart, on trivia, scroller and the card game, to see whether they converge.

**What to give the agents.** The round-1 brief, with section 5 delivered as a real `threshold.d.ts`; no round-1 sketches. Ask for the personalized version as an `extend` patch only.

**What to measure.**

| Measure | How | Round 1 | Predicted under v1 |
|---|---|---|---|
| Plain lines | One counting script, non-blank and non-comment | 339 over eight games | About 200 (below) |
| Core lines | Lines that answer one of the six | 52, about 40 of them stock answers | About 12, none of them stock |
| Personalized patch | Lines, and how many restate plain | 129 as diffs; pente and adventure were written as standalone copies | Every game patches; no restated rule |
| Escapes | Each name used that the surface lacks | Not applicable | The gap list for v2 |
| Code against data | Rule functions per game, and lines inside them | Not counted | At most one function per rule that is the game's own |
| Text play | Hand-written text-only lines; "falls short" items left | 0 lines; 1 to 5 admitted shortfalls per game | 0 lines; fewer shortfalls |
| Convergence | Two agents, one game: same keys and same pieces? | Not applicable | Same spine and same top-level keys |
| Type errors | `tsc --noEmit` against the `.d.ts` | Not applicable | Recorded per sketch on first check |

Predicted plain lines, from each sketch's own estimate of what the fixes would remove. These are predictions to be tested, not measurements.

| Game | Round 1 | Predicted | Basis |
|---|---|---|---|
| trivia | 49 | 26 | The rewrite in section 5 |
| pente | 33 | 28 | Five core lines go (`pente3d/NOTES.md (e)`) |
| scroller | 41 | 38 | Three stock core lines go (`sidescroller/NOTES.md (b)3`) |
| survival | 42 | 32 | Four core lines, and item meanings from 13 to 7 (`survival/NOTES.md (e)1`, `(e)2`) |
| paintball | 16 | 11 | Four stock answers and `timing` go |
| adventure | 40 | 32 | The core block shrinks to one line and the trigger goes (`text-adventure/NOTES.md (e)1`, `(e)2`) |
| party | 25 | 19 | Six core lines go (`party-prompt/NOTES.md (b)1`) |
| hub | 93 | about 15 | With `exchange` and `gameDoor` (`hub/NOTES.md (e)2`) |
| **Total** | **339** | **about 201** | |

**Stop rule.** If round 2 escapes cluster on one or two pieces, fix those and build. If two agents writing the same game disagree on its spine, the surface is not yet obvious enough and needs a third pass before anything is built.
