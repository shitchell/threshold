# The round-2 authoring surface — design record

Written 2026-12-26 by Claude (the design agent for round 2), from `round-1/SYNTHESIS.md` §5, the
binding `RULINGS.md` beside this file, and the library digest. It records what `threshold.d.ts`
says and why. Every choice marked "Claude's" is this agent's own reasoning; the owner has decided
none of it. Library ids can be read with `cairn inspect <id> --no-registry`.

The surface in numbers: one ambient module, 43 exported names (6 functions, `fx`, 36 types), 29
optional keys on the one object a Game writes, 6 world kinds, 4 step kinds, 24 effects. For
comparison, the synthesis's §5 declared 29 names and used about 29 more that it left undeclared.

## 1. Departures — read this first

**From a ruling.** In each case the ruled *meaning* is kept and the *shape* differs.

| # | Ruling | What the surface does instead | Why |
|---|---|---|---|
| 1 | Row 7: "`extend(base, patch)`", with `also()` to append to a rule | No `also()` function. In a patch, `{ also: rule }` written where the rule goes keeps the base's rule and appends. | Measured with the repository's compiler (tsc 5.9.3): a rule wrapped in a helper call inside the patch object loses its types. Three signatures for `also` were tried. One gave `who: Thing<any>`. One gave `who: Thing<unknown>` (no metrics at all) whenever the patch added no metric of its own. One never saw the metrics the patch adds. The data form is fully typed in all three cases and needs no import. Cost: `also` is now a reserved key in an `on` table, so a thing whose id or kind is literally `also` cannot be keyed there. |
| 2 | Row 6: "core rules — they add to the stock behaviour" (the synthesis put a `Rule` in each `core` slot) | `core` holds only data. The rule for a core moment is written in `on` (`on.enter`, `on.exit`, `on.eliminate`, `on.acquire`, `on.resolve`) and adds to the stock behaviour chosen in `core`. | One home for rules. The six answers stay printable, which R1 needs ("The loader prints the six answers and the door shows them."). A stock word and a rule can be stated together (`core.eliminate: 'spectate'` plus `on.eliminate`), which a single slot holding either could not do. Creature elimination uses the same table (`on.eliminate.troll`). `core.resolve` may still be a function, because a win check returns an outcome, not effects. |
| 3 | Row 11: "`fx.patch(obj)` and `fx.change(recipe)` for state" | `fx.patch` only. | The note on gap 6 says "prefer `fx.patch(obj)` and typed builders on state pieces; a recipe-function form, if kept, must print the change it made". Its only round-1 user was the hub's hand-written trade, which is now the `exchange` feature. If round 2 needs it (array surgery in a card game), it will show up in `ESCAPES.d.ts`. |
| 4 | Rows 8 and 15, and §5: `ask`, `poll`, `reveal` and the worlds are functions; `board` is a `World` | They are plain objects with a `kind` (`{ kind: 'poll', … }`, `{ kind: 'side-view', … }`). The names are kept. `board()` is still a function, but it makes a *state piece* that lives in `state`; the spine of a board game is `turns`. | Section 4, choices A and F. In short: a rule inside `poll({ … })` type-checked as `who: Thing<unknown>`, `state: unknown`; the same rule in a plain object is fully typed. And a patch must be able to reach inside a world (`world: { things: { zombie: { drops } } }`), which an opaque `World` value does not allow. |
| 5 | Row 9: durations are typed strings, key `lasts` | Followed, but minutes are `'10min'`, not `'10m'`. | `m` is metres in the same file (`size: '1000m'`); one letter should not mean two units (`v0:D48`). |

**From the library.** None intended. Four places where a reader should look twice:

- **`fx.raise` and `v0:D53`.** D53 says "Follow-ons are raised only by declared triggers, never by an effect changing state mid-batch." `fx.raise` (kept from the synthesis) is an explicit request, in the effect list, for a follow-on that runs after the action commits. It is declared data and not a mid-batch state change, so it fits D53's reason, but not its literal "only by declared triggers". If the letter is meant, remove `fx.raise` and let step pieces and triggers be the only raisers.
- **`score` and `v0:D59`.** D59 names health and height as the built-in metrics. The surface also gives every Room a per-traveler `score`. It is Room-scoped and owned by the Game (`<game>:score`), not a Realm global, so D59 is untouched; it is still a third name a Game gets without declaring it.
- **`height` and `v0:D38`.** D38 says using a global metric is "an EXPLICIT manifest declaration (with its translation)". For health that declaration is `core.vitality`. For `height` there is none: it is readable on every thing and writable with `fx.add`, with nothing in the manifest saying so. Left this way because height is a dogfood metric that no sketched game writes (ledger, section 6).
- **`project:U4` and the type-checker.** R1 is already flagged for the owner. One thing the surface adds to that flag: `tsc` cannot see whether a `WRITE IT` answer was written. Only the loader will refuse such a Game, and the sketches have no loader.

## 2. How this was checked

- `threshold.d.ts` type-checks alone under `--strict` (`tsc -p docs/sketches/round-2`).
- `_proof/trivia` checks clean: `{"tsc_errors":0,"plain_lines":27,"personalized_lines":11,"escapes":0}`.
  A deliberate error (`costs: 'gueses'`) made the script report `"tsc_errors":1` with
  `Type '"gueses"' is not assignable to type 'Name<{ guesses: Metric<number>; }> | undefined'. Did you mean '"guesses"'?`;
  it was then removed and the count returned to 0. Anyone can repeat this.

The next three were run in the session's scratchpad and are **not in the repository**, so they
are the author's word, not a repeatable test:

- Seventeen deliberate mistakes produced seventeen errors: a built-in metric declared; a misspelt metric in
  `costs`, in a trigger, in `fx.add` and inside `{ also }`; `fx.add` on a flag; an option on the wrong step
  kind; an unknown world kind; a hidden inventory; a bare-number duration; a misspelt state key in
  `fx.patch`; a state key the base does not have, in a patch; an item made from an id (`fx.give(who, 'coin')`);
  a wrong core word; a limit with no unit; a rule returning something that is not an effect; an unknown
  top-level key.
- An `ESCAPES.d.ts` adding a world kind, a step kind, an effect, a `GameDef` key, a `Basics` field, a `Core`
  answer and a metric kind merged cleanly and was counted as 7. A second one adding a `Ctx` field also merged.
- All eight round-1 games were re-written against the surface, plain and personalized, and all sixteen files
  check clean. **This says nothing about size or obviousness**: the author of the surface wrote them, and
  their content was shortened. Round 2 is the measurement.

## 3. The rulings, and where each one lives in the surface

| Ruling | In the surface | Alternatives seen in round 1 | Library |
|---|---|---|---|
| **R1** core six answered by a declared piece | `core?: Core` is optional and all data. The table above `Core` states what each spine answers and marks the cells a Game must write (`WRITE IT`). | Six explicit keys (all eight); silence means "the usual" (scroller, hub); a named profile (pente, party); `na: […]` (trivia) | `project:U4`, `project:U5` |
| **R2** two health modes, default by Room lifetime, no clamp | `core.vitality: 'na' \| 'health' \| { ceiling?, mode?: 'real' \| 'borrowed' }`. `room.keep` decides the default mode; the table has a "Room kept" column. `core.eliminate: 'respawn'` refills borrowed health; with real health the Game's `on.eliminate` says what a traveler wakes with. | `vitality: 'health'` (scroller, adventure), `standard` (survival), `{ ceiling }` (trivia). The synthesis had `borrowed?: boolean` and a default by spine. | `v0:D56`, `v0:D57`, `project:P8` |
| **R3** a carried item works wherever its conferral can apply | `interpret` is keyed by conferral. Stock meanings are stated in one comment: `damage` → `'hurt'` (a strike on a thing with no health), `vitality` → `'heal'`. `refuse` (verb, tag or item id → message) is checked first. Breaking is `fx.strike`. | Keyed by verb (pente, survival, paintball) or by conferral (trivia, adventure, party); world reacts unasked (trivia, paintball) or the game sends the blow (scroller, pente) | `project:U5`, `v0:D43`, `v0:D54`, `v0:D19` |
| **R4** only declared data creates items | Items enter play through `ThingDef.item`, `Loot` (`holds`, `drops`) and `items.lend` / `items.prize`. `fx.give` and `fx.move` take an existing thing, never an item id, so a rule cannot mint (checked: `fx.give(who, 'coin')` is a type error). The Realm cap is configuration, not surface. | Legend `{ item }` (scroller), `things.x.item` (adventure), loot tables (survival), `lend` / `prize` (paintball) | `v0:D29`, `v0:D38`, `project:P2` |
| **R5** text players get verbs above the controls | Nothing to write. Stated on `World` ("the text layout and its verbs: go to a named thing, aim by name"). | — | `project:U7` |
| **R6** build order | Not a surface matter. `first-person` and `arena` are typed. | — | — |
| **R7** the stage is its own surface | Nothing to write for the common case; stated on `Rounds`. `views.stage` gives the stage its own layout. | `surfaces: sharedScreen()` (trivia); an implicit stage (party); `views: { phone }` (hub) | `v0:D14` |
| **Row 4** game units | Every amount in a rule is in the Game's units: `fx.hurt`, `fx.heal`, `ThingDef.health`, `ThingDef.confers`, and `c.amount` ("already in this Game's units"). Stated in the file's header with the three-heart example. | Ceiling units (trivia, scroller, adventure) or stored 0–100 (survival). The synthesis chose stored units. | `v0:D37`, `project:P17` |
| **Row 5** a value per player is a metric | `metrics` (per traveler) and `state` (per Room). `fx.add` / `fx.set` for the first, `fx.patch` for the second. | Metric (trivia, paintball, party) or Room state (pente, hub) | — |
| **Row 6** core rules add | Departure 2 above. | Replace (scroller, survival) or add (hub) | — |
| **Row 7** `extend(base, patch)` | `extend` and the `Patch<T>` type. A theme is a patch; patches chain. Departure 1 above for `also`. | `extend` (trivia, survival, hub), `.with` (scroller, paintball, party), standalone copies (pente, adventure) | — |
| **Rows 8–15** names and shapes | `rounds` with `steps`; `lasts` everywhere a thing has a length (steps, turns, rounds, cues); one context with `who` and `target`; inline `metrics` read as `who.<name>`, reset with `renew`; `players` with `teams` beside it; "ticked" is never written; `board` (the grid) and `cards` (the layout); the `ask` step and `fx.ask`; `look` is the asset flavor only (descriptions are `text`); `world` is data and `c.world` the read side. | See the synthesis §4 | — |
| **Gap 6** every change is an effect | No update function anywhere. `Board.put` / `Board.clear` are typed builders on a state piece. | — | `v0:D54` |
| **Gap 8** checks after the effects apply | `Step.until`, `core.resolve.when` and `conditions.<x>.while` are data (`Test`, `When`). `core.resolve` may be a function; its comment says to prefer the data form. | `everyone()` (trivia), `everyoneAt()` (scroller), `during()` (survival), a function (pente) | `v0:D53`, `v0:D46` |
| **Gap 12** a grant that cannot fit | Said on `fx.give` (the Realm mailbox). `fx.must(…)` and `fx.attempt(…)` both take a group. | — | `v0:D54`, `me:personal:V5` |
| **Gap 16** things carry health and confer | `ThingDef.health` and `ThingDef.confers`; effects take any `Thing`. | A bare number in state (adventure's troll); `zombie` in scatter (survival) | `project:P13` |
| **Gap 17** previews | Stock words for meanings, `Outcome.because`, `blurb`; the dry run is the framework's. | — | `v0:D46` |
| **Teams** | `teams`, `Thing.team`, `Rounds.wonBy: 'last-team-standing'`, cue `tint: 'team'`. | `teams: 2`, `traveler.team.colour` (paintball) | — |

**Things the surface must not lose** (the last section of the rulings):

| Decision | Where it survives |
|---|---|
| `v0:D38` / `v0:D51` | Own metrics are "owned by this Game as `<game>:<name>`". Declaring `health` or `height` is a type error in `game()` and in `extend()`. `scope: 'shared'` asks for the Realm's metric "of this name and kind". `scope: 'realm'` is the Game's own, readable by others. |
| `v0:D40` / `v0:D41` / `v0:D58` | `conditions`: absent = dormant; `true` honours; `false` refuses "even if the Realm switches it on"; `pace` sets the clock's speed here, and the comment says it "never runs where the condition is dormant". |
| `v0:D45` | `look` takes flavors "in order"; the header says files are found by folder and nothing lists a file. |
| `v0:D47` / `v0:D48` | Quantities carry their unit and pass through one layer: `core.acquire.limit: '25kg' \| '40L'`, `size: '1000m'`. `height` is "metres, shown to each viewer in their own units". |
| `v0:D50` | `game()` says a refused Game is shown to players in the hub; the `hall` kind says a failed Game gets a sealed door that says why, and a notice lists server warnings. |
| `v0:D55` | `room.judge: 'arrival' \| 'tick-start'`. |

## 4. Choices beyond the rulings

Each is Claude's. "Dialects" are what the round-1 sketches wrote.

**A. Data with a `kind`, not constructor functions** — for steps, worlds, predicates and random draws.
- Chosen: `{ kind: 'poll', … }`, `{ kind: 'side-view', … }`, `{ everyone: { metric, atMost } }`, `{ draw: […] }`.
- Dialects: `poll({…})`, `sideView({…})`, `everyone('guesses', 0)`, `draw(list)` (the synthesis); `world: { kind: 'side-view', … }` (scroller already wrote plain data).
- Why: (1) Measured: TypeScript infers a Game's state and metric types from the object passed to `game()`, and a generic helper call nested in that object is resolved before those are known, so every rule inside `poll({…})` saw `unknown`. Plain objects are typed from the outside in. (2) A patch can reach inside data and cannot reach inside the result of a call. (3) The brief's own rule: "If something can be plain data, make it data, not code." It also removes one import per piece used. `project:V10` (types and "does it compile" as the feedback loop), `project:P2`.

**B. State and metric types are inferred (`game<S, M>`), and metric names are checked.**
- Chosen: `who.guesses` is a `number` because `metrics: { guesses: budget() }` says so. `fx.add(who, 'gueses', 1)`, `costs: 'gueses'` and `{ metric: 'gueses' }` are type errors. `fx.add` rejects a flag. `fx.patch` is checked against the state type (through `Effect<S>`), so a misspelt state key is an error.
- Dialects: the synthesis typed metric names as `string` and `fx.patch(change: object)`; handles (`armour.add(target, -1)`) in paintball and hub.
- Why: a misspelt name is the likeliest mistake in a file like this, and each one is otherwise found only at load or never. `v0:D49` wants an unsupported manipulation of a metric to be an error; here part of it is a compile error. Cost: every rule-bearing type carries `<S, M>`, and a helper written outside `game()` must name its types (`Ctx<State, typeof metrics>`); the header says how.

**C. One `Thing`, and a context with no holes.**
- Chosen: travelers, creatures, pieces, board cells and items are all `Thing<M>`. `Ctx` always has `who`, `target`, `item`, `amount`, `round`, `entry`, `left`; what an action does not carry is a thing of kind `'nothing'` or `0`. Every effect takes any thing; on a thing that lacks what the effect acts on it ends "not applicable".
- Dialects: the synthesis named `Traveler`, `Thing`, `Item`, `Cell` and `Piece` without declaring them, and made `target`, `item`, `amount`, `round` and `step` optional. Read against `--strict`, its own trivia example reads `step.left` from an optional `step`, and paintball's `fx.eliminate(target)` passes an optional `Thing` where a `Traveler` is asked for; neither would compile. (Read, not run: that surface was never a compilable file.)
- Why: gap 16 already asks for creatures and pieces to be hurt, healed and eliminated like travelers; one type is that, said once. "Not applicable is harmless" (`v0:D54`) and the tolerant reader (`v0:P11`) are exactly the rule that a missing thing reads as nothing. It removes every `?.` and `!` from game code. `project:P13`. Cost: a rule can read `c.item` where there is none and get nothing back; the types do not stop it.

**D. `interpret` meanings: four stock words, a rule, or either with targets and a use limit.**
- Chosen: `'hurt' | 'heal' | 'eliminate' | 'weigh'`; a rule; `{ do, target?, once? }`.
- Dialects: a rule (trivia, survival, paintball); `{ target, do }` (pente); a stock `heal` (adventure); a handle `vote.weight` (party). The synthesis also had `{ metric }` and the word `'damage'`.
- Why: stock words let the door say what an item does here (gap 17). `'weigh'` is party's "influence means vote weight" in one word. `once` is gap 4's "let a game set `once` beside its meaning". `{ metric }` was dropped: nothing says whether it adds, multiplies or sets, and a one-line rule does. The words are effects (`hurt`), not conferrals (`damage`), so `interpret: { damage: 'hurt' }` does not read as a tautology.
- Also Claude's reading, not a ruling: a conferral named after a condition the Game honours afflicts it, unasked. It follows from R3 ("wherever its conferral can apply") and `v0:D40` (a condition can apply exactly where the Game honours it).

**E. Step events.**
- Chosen: a `poll` with `right` raises `right` or `wrong`; without, `pick`. An `ask` raises `answer`. A `reveal` raises `shown` once per answer with the weight of the picks it got. A step's `on` answers them.
- Dialects: trivia's hand-built `answer` / `right` / `wrong`; party's `reveal(vote, { then: score })`.
- Why: the synthesis's trivia needed `right` / `wrong`; party needs scores to land at the reveal, not at the vote, or the scoreboard spoils it. `audience` on a poll replaces party's `enter.audience` and `weights.audience`.

**F. `board()` is a state piece.**
- Chosen: `state: { board: board(19, 19) }`, read as `state.board`, with `put` and `clear` returning effects. The spine is `turns`.
- Dialects: `state.board: grid(19, 19)` (pente — this is its dialect); `world: board(…)` with queries on a module-level handle (the synthesis).
- Why: a board *is* Room state. Kept in `state` its type reaches rules through `S` with no third type parameter, and its queries read the state the rule was given, not an ambient "current" one — so rules stay pure in the plain sense (`v0:P6`). Ruling row 11 expects state pieces to "keep their own builders".

**G. One `things` map and one `ThingDef` for every world kind.**
- Chosen: `things: { id: ThingDef }` on all six kinds; the side-view `legend` takes the same `ThingDef`.
- Dialects: `legend` and `things: [{ item, at }]` (scroller), `scatter` (survival), `things` (adventure), `hall(pieces)` (hub). The synthesis had `Cell`, `Scatter`, `Place`, `ThingDef`, `Piece`.
- Why: one shape to learn (`project:V4`), and keyed maps are what a patch can reach — survival's note (e)7 asked for exactly that.

**H. Smaller pieces.**

| Choice | Dialects | Why |
|---|---|---|
| `fx.destroy` folded into `fx.remove`; `fx.resolve` takes an `Outcome` only | `destroy` and `remove` (synthesis); `fx.resolve('won')` (adventure) | One way to take a thing away; an outcome always carries `because`. |
| `fx.drop`, `fx.use`, `fx.once`, `fx.mark` added | `dropInventory` (survival), `use(who, it, 'consume')` (scroller), `once([...])` (adventure), `lasts: 'round'` on a cue (paintball) | Each is one line and each was needed by a round-1 game as assigned. `fx.mark` is gap 19's "a lasting mark is piece state, not a cue". |
| `Outcome.at` | `cues.resolve.at: (state, outcome) => …` (pente) | Pente's note (e): let an outcome carry a place. Keeps cues free of functions. |
| `score` on every thing | `metrics: { score: int }` (party); assumed (synthesis trivia) | `'by-score'` has to rank on something. See departures. |
| Physical limits as unit strings | `{ limit: 'mass', max: 25 }` (survival, synthesis) | A bare 25 has no unit to check — the same reason row 9 gives for durations. `v0:D48`. |
| `Hud.inventory` cannot be `false` | — | `project:U2` by construction (`project:P2`). |
| `room.many`, `room.judge` | `room: 'persistent'` (survival) | `v0:D20`'s second axis and `v0:D55`'s option, neither of which the synthesis surface had. |
| `core.enter: 'watch'` | "spectate-only" in the round-1 brief | The fourth join policy the brief lists. |
| Hall doors are data (`doors?: string[]`, default every listed Game) | `scene: (_s, { realm }) => hall(realm.games.map(doorFor))` (hub) | The list of installed Games is not known when the file is written; a rule-shaped scene would need the catalog power in every hub. |
| `Worlds`, `Steps` and `Fx` are interfaces | — | So `ESCAPES.d.ts` can add a kind or an effect by declaration merging, and so can the framework later (`project:G5`: additive). |
| `Entry` allows extra keys | `each?: unknown[]` (synthesis) | Steps read `question`, `choices`, `right`; a Game's own keys ride along and are read as `c.entry`. |
| `vitality` stays the word for the core answer and the conferral; `health` is the metric | Gap 10 suggested one word | `v0:P10` wants the game-neutral name on shared objects; `v0:D59` names the metric. |

## 5. Flexibility weighed (YMGNI)

`(effort saved later × likelihood) / effort now`, as the owner prefers it shown.

| Piece | Cost now | Saved later | Likelihood | Call |
|---|---|---|---|---|
| Kinds as mergeable interfaces | 2 extra names | Every new world or step kind is additive; `ESCAPES.d.ts` could not add one otherwise | Certain: round 2 adds two unfitted games | Built |
| Checked metric and state names | `<S, M>` on rule types | Every misspelt name, for the life of the project | High | Built |
| `fx.drop`, `fx.use`, `fx.once`, `fx.mark`, `Outcome.at` | 5 lines | Five known round-1 needs | High | Built |
| `scope: 'shared'`, `conditions: false`, `pace`, `room.judge`, `room.many` | 5 words | Settled decisions that would otherwise be lost from the surface | Low in round 2 | Built: a ruling requires them |
| A third type parameter for a typed `c.world` per kind | A parameter on every rule type | Typed queries per world | Only the board needed it | Not built: the board is a state piece |
| `fx.change(recipe)` | 1 line, plus printing its diff | Array surgery in state | Low now | Not built; round 2 will say |
| A list-valued metric (a hand of cards) | 1 function and its visibility rules | The hidden-hand game | Certain | Not built **on purpose**: it is what that game is there to measure |
| Type-level enforcement of `WRITE IT` | Conditional generics on `game()` and unreadable errors | A load-time check moved to compile time | — | Not built; the loader's job |

## 6. Left out, with the trigger that brings each back

| Left out | Brought back when |
|---|---|
| Placing or re-mapping controls (`v0:D22`) | The first Game whose derived controls are wrong for it |
| A per-Game ceiling or rate for a shared metric other than health (`v0:D37`) | The first Game that declares a bounded metric with `scope: 'shared'` |
| Reading another Game's metric; opening one's own to other writers (`v0:D38`) | The first Game that reads `<other>:<name>` |
| A manifest line for writing `height` (`v0:D38`) | With the item above, or when height stops being a dogfood metric |
| A core word for "no stock behaviour, only my rule" (synthesis §4 row 6's cost) | The first Game whose `on.enter` or `on.eliminate` must not be added to anything |
| Item mass and volume readable in rules (`v0:D47`) | The first rule that needs them; `core.acquire.limit` covers the sketched games |
| Netcode tier per Game (`v0:D27`) and Realm-level shared state (`v0:D34`) | The first Game that needs to state either |
| Per-instance item state (food that spoils over days) | Survival, if its round-2 sketch asks |
| A typed `c.entry` | If round-2 notes report the cast as friction |

## 7. What the compiler cannot check

The loader will; the sketches have none. A sketch can be wrong in these ways and still report 0 errors:
no spine at all; a `WRITE IT` answer not written; two pieces that contradict; a rule that is not
pure (`Math.random` and `Date` still exist; the DOM, `console` and timers do not, see below);
a metric used in a way its kind does not support beyond add-on-a-flag; an action name in `on`
that nothing raises; an id in `things`, `doors`, `lend` or a `target` string that names nothing.

## 8. The check script

- `tsconfig.json`: `strict`, `noEmit`, target `ES2022`, module resolution `bundler` (so `./plain`
  resolves). `lib` is `ES2022` only, so game code has no DOM, no `console` and no timers — "never
  does I/O", partly by construction. `types: []` so nothing from `node_modules/@types` leaks in.
  `skipLibCheck` is off, because with it on the declaration file and `ESCAPES.d.ts` would not be
  checked at all. It lists only `threshold.d.ts`, so `tsc -p` here checks the surface by itself.
- `check.sh` writes a temporary project that extends that file and lists the declaration file plus
  every `.ts` / `.d.ts` directly inside the folder, then runs the repository's `tsc` with
  `--noEmit --strict --target ES2022`.
- `tsc_errors` counts lines that carry an error code. **A check that did not happen counts as 1**
  (no folder, nothing to check, no compiler, a compiler that failed without an error line), so it
  can never read as a pass (`project:V5`).
- Line counts use the compiler's own parser: a line counts if it holds at least one token of
  code. Blank lines, comment-only lines and the inside of block comments do not count; a line of
  code with a trailing comment does.
- `escapes` counts declarations in `ESCAPES.d.ts`. A `declare module '…' { }` or `declare global { }`
  wrapper is looked through and not counted, because adding to the surface requires one; imports
  and exports are not declarations. One interface block is one escape however many members it
  has, so the brief asks for one declaration per need.
- `"folder"` is the absolute path. The script exits 0 always.
- **Stricter than this exists in the repository.** `tsconfig.base.json` also sets
  `noUncheckedIndexedAccess`; the check does not, because the task named `--strict` only. Under
  that flag the author's trial Pente fails with 4 errors, all from destructuring the cells that
  `Board.rays()` returns (`([a, b, c]) => …`); the other seven trial games and the proof game
  still pass. Real Games will be compiled under the stricter setting, so the board kit's return
  types need another look before it is built.

## 9. Things round 2 should be read for

- **The patch cost of game units (row 4).** A patch that changes the ceiling changes what every
  written amount means. In the author's own trial, scroller and adventure each restated a rule
  or a `confers` number in `personalized.ts` for that reason alone. If the sketches show the same,
  it is a cost of the ruling, not of the game.
- **`on.eliminate` as a table.** `{ traveler: …, troll: … }` is keyed by who was eliminated, while
  `touch: { coin: … }` is keyed by what was touched. The comment says "the thing the action
  happened to"; watch whether authors find that obvious.
- **The text-entry cast.** `c.entry` is `unknown`.
- **Whether authors write the `WRITE IT` answers** without a loader to make them.
