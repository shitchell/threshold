# Round 2 synthesis — is the surface ready to build?

Written 2026-12-26 by Claude (the synthesis agent for round 2). Read: `BRIEF.md`, `threshold.d.ts`, `SURFACE.md`,
`RULINGS.md`, `round-1/SYNTHESIS.md` §9, the library digest, and every file in the thirteen sketch folders. All
thirteen folders are present, each with its five files; none is missing.

- Paths are relative to `docs/sketches/round-2/`. `NOTES (b)2` means section (b), item 2 of that sketch's `NOTES.md`.
- Short names: **trivia-a/b**, **scroller-a/b** (`sidescroller-*`), **card-a/b** (`card-game-*`), **pente** (`pente3d`),
  **survival**, **paintball**, **adventure** (`text-adventure`), **party** (`party-prompt`), **hub**, **race**.
- "Measured" means I ran it for this document. "Self-reported" means it comes from a sketch's own notes.
- Every judgement and every decision in `threshold.v2.d.ts` is Claude's. The owner has decided none of it.

How to repeat the measurements: `bash check.sh <folder>` checks against v1, and `bash check.sh <folder> threshold.v2.d.ts`
against v2. `_proof-v2/` holds eight games restated against v2 with no escapes, and `_proof-v2/mistakes/`, which must
report exactly 29 errors.

## 1. Verdict against the stop rule

**Fix-then-build. No pair disagreed on a spine, and the escapes cluster; v2 fixes the clusters.**

1. Same spine in all three pairs of twins; all thirteen authors called their spine obvious.
2. 13 of 13 type-check against v1 with no cast, `any` or `!` (measured); the eight round-1 games take 189 lines, 201 predicted.
3. 35 escapes; 20 are from the two games the surface was never fitted to (card game 15, race 5).
4. The other 15, over eight sketches, are mostly one fault: v1 says what a spine raises, not what it does by itself.
5. Not "build": 11 of the 35 rule functions in the plain files restate a spine default that v1 leaves undefined.
6. Not "third-pass": the fixes are local. v2 adds 10 names and 1 key, and 30 of the 35 escapes are gone under it.
7. Shown, not claimed: the seven games those 30 came from are restated in `_proof-v2/` with no escape file, and type-check.
8. What is built first needed least: `rounds` drew 5 escapes and `text` 4, each answered by one key or one stated default.
9. Not proven: v2's `Turns`, `deck()` and stated defaults have only their author's check so far (open item 20).

How far this stretches the rule. "One or two pieces" fits 15 of the 35 exactly: the card game's two, a card table
and a thin `turns`. Five more are one piece left out on purpose (a top-down world). The other 15 are not a piece but
one cause, unstated defaults, spread thin; I count that as a cluster because one kind of fix answers it. A reader who
does not should take this verdict as "a third pass limited to `turns`, `deck()` and the stated defaults", which is
what open item 20 asks for in any case, and which need not hold up `rounds` and `text`.

## 2. Measurements

**All 13 type-check against v1; 11 of 13 against v2, and the two that break do so only because v2 now declares what
they had escaped for. 355 plain lines, 195 personalized lines, 35 escapes.**

Measured with `check.sh` on 2026-12-26. "Tokens" is my own count of code tokens in `plain.ts`, added because line
counts depend on how long an author lets a line run (survival's 19 lines hold more tokens than pente's 29).

| Folder | Type errors (v1) | Plain lines | Personalized lines | Escapes | Type errors (v2) | Plain tokens |
|---|---|---|---|---|---|---|
| trivia-a | 0 | 38 | 11 | 1 | 0 | 361 |
| trivia-b | 0 | 35 | 10 | 2 | 2 ¹ | 429 |
| sidescroller-a | 0 | 35 | 14 | 2 | 0 | 215 |
| sidescroller-b | 0 | 38 | 14 | 1 | 0 | 264 |
| card-game-a | 0 | 27 | 25 | 7 | 2 ² | 219 |
| card-game-b | 0 | 29 | 29 | 8 | 0 | 315 |
| pente3d | 0 | 29 | 11 | 0 | 0 | 352 |
| survival | 0 | 19 | 8 | 2 | 0 | 375 |
| paintball | 0 | 13 | 13 | 2 | 0 | 112 |
| text-adventure | 0 | 25 | 21 | 4 | 0 | 270 |
| party-prompt | 0 | 23 | 15 | 1 | 0 | 151 |
| hub | 0 | 7 | 14 | 0 | 0 | 41 |
| race | 0 | 37 | 10 | 5 | 0 | 266 |
| **Total** | **0** | **355** | **195** | **35** | **4** | **3370** |

¹ `TS2687`, reported once on each side: v2 declares `Ctx.step` and the sketch's escape declares it `readonly`.
² `TS2717`: v2's `Action.choose` takes a list or a function and the escape declared a function only. `TS2430`: v2's
`Card.rank` is a number and the escape put `rank: string` on every Thing.

**Against v2, three ways (measured):**

| Check | Passing |
|---|---|
| Each folder as it stands, escapes included | 11 of 13 |
| Each folder's two game files with its `ESCAPES.d.ts` left out | 4 of 13 (trivia-a, scroller-b, pente, hub) |
| The eight games restated in `_proof-v2/`, no escapes | 8 of 8 |

The middle row is low because nine sketches use a name v2 spells differently or answers with a default (`idle`,
`timeout`, `respawnAt`, `takesTurns`, `join`, …). The restatements are mine and say nothing about obviousness.

**Under the repository's stricter compiler flag** (`noUncheckedIndexedAccess`, set in `tsconfig.base.json`): 12 of 13
pass against v1, and pente fails with 5 errors, as `SURFACE.md` §8 warned. Against v2 pente passes; the only failures
are the two on-purpose breaks above.

**Comparison with round 1 and with the predictions** (`round-1/SYNTHESIS.md` §9). Round 1 counted by hand.

| Game | Round 1 | Predicted | Round 2 | Under v2, restated by me |
|---|---|---|---|---|
| trivia | 49 | 26 | 38 / 35 | 25 |
| pente | 33 | 28 | 29 | 29 (unchanged) |
| scroller | 41 | 38 | 35 / 38 | 26 |
| survival | 42 | 32 | 19 | 18 |
| paintball | 16 | 11 | 13 | 13 |
| adventure | 40 | 32 | 25 | 25 |
| party | 25 | 19 | 23 | 22 |
| hub | 93 | about 15 | 7 | 7 |
| **Eight games** | **339** | **about 201** | **189** (186 to 192 by choice of twin) | 165 |
| card game (new) | — | — | 27 / 29 | 24 |
| race (new) | — | — | 37 | not restated |

Trivia missed its prediction by 9 to 12 lines. Both authors wrote a `solved` flag, a rule to make a pistol hit a card
and a guard on the apple; v2 makes all three the poll's own, which is where the 25 comes from.

| Measure | Round 1 | Predicted | Round 2 | Met? |
|---|---|---|---|---|
| Plain lines, eight games | 339 | about 200 | 189 | Yes |
| Core lines, eight games | 52, about 40 stock | about 12, none stock | 14 or 15 lines inside `core` blocks (22 over all 13); none restates a spine's answer | Yes |
| `WRITE IT` answers written, with no loader to insist | — | watched (`SURFACE.md` §9) | 13 of 13 | Yes |
| Personalized patch | 129 as diffs; two standalone copies | every game patches; no restated rule | 13 of 13 use `extend`; 106 or 107 lines for the eight; 10 lines restate plain (card-a 5, card-b 3, pente 1, paintball 1) | Partly |
| Escapes | — | the gap list | 35 declarations, 18 needs | — |
| Code against data | not counted | at most one function per rule that is the game's own | 35 rule functions, 52 lines inside them (self-reported); about 11 are a spine default written by hand | Partly |
| Text play | 0 lines; 1 to 5 shortfalls a game | 0 lines; fewer shortfalls | 0 lines in 13 of 13; 85 shortfalls, 6 to 8 a game (measured: bullets under each "falls short") | Lines yes; shortfalls no |
| Convergence | — | same spine, same top-level keys | same spine 3 of 3; keys mostly (section 3) | Spine yes; keys partly |
| Type errors on first check | — | recorded | 0 in all 13 (self-reported) | — |

Three cautions on these numbers.

- **Zero type errors says less than it looks.** Eleven of thirteen authors say so themselves (all but pente and
  race): most of what could be wrong in a game is a plain string the checker cannot see.
- **The shortfall count is not comparable.** Round 2's brief asked for the list outright. Most of the 85 are three
  complaints repeated: a clock that does not wait for a text player, rules the door cannot read, and lines that may
  reach the wrong audience.
- **Of the four things `SURFACE.md` §9 said to watch, none bit hard.** The `WRITE IT` answers were all written (the
  table above). Nobody read `c.entry`, so the cast was never needed.
  `on.eliminate` keyed by who was eliminated was used three times (scroller-b, survival, adventure) and read as
  intended. The patch cost of game units showed up once among the five patches that set a health scale: adventure
  escaped (`Hud.health`) rather than restate three numbers. The two scrollers went from 100 to 3 and restated
  nothing, because their only amounts are the library's; the two trivias had no health in plain.

## 3. Convergence

**Same spine in all three pairs. The top-level keys differ in four ways, and two of them point at the surface.**

| Game | Spine | Plain keys, a | Plain keys, b | Shared |
|---|---|---|---|---|
| trivia | `rounds`, a `poll` then a `reveal` — both | name, blurb, players, metrics, rounds, interpret | metrics, rounds, on, interpret | 3 |
| scroller | `world: side-view` alone — both | players, world, core, on | players, world, state, on, core | 4 |
| card game | `turns` alone — both | blurb, players, turns, *idle*, state, actions, on, core | blurb, players, turns, *away*, state, actions, interpret, core | 6 |

(*Italic* = an escaped key.) The personalized patches agree more closely still: scroller's two use the same seven
keys; trivia's share five (of seven and six); the card game's share five (of five and six).

**Trivia.** Both chose `rounds`, weighed a world beside it for the sake of the physical cards, and dropped it for the
same reason (`poll.of` already makes them). Beyond the spine they wrote the same two metrics under the same names
(`guesses`, `solved`), the same escape (`Ctx.step`) and, character for character, the same `core` line in the patch.
They differ in:

- Where a step's rule lives. Trivia-a put `right` in the step's `on`; trivia-b in the Game's `on`. The surface offers
  both and says nothing to choose by. The same split holds for `interpret.damage`.
- Manifest lines. Trivia-a wrote `name`, `blurb` and `players`; trivia-b wrote none. All three are optional.
- What a shattered card means. Trivia-b escaped (`broken`); trivia-a assumed. The surface was silent.

**Scroller.** The legends are identical, all seven entries. So are three rules (coin, bonk, fall), the `fx.take`
escape and its signature, both `core` answers, and the mushroom rule in the patch. They differ in one thing:

- The checkpoint. Scroller-a escaped (`core.respawnAt`), per traveler. Scroller-b built it from Room state and two
  rules, shared by the Room, and says the shape was partly chosen "because the API makes it easy". The surface has no
  per-traveler value that holds a place, so the two games play differently. v2 gives the spine the checkpoint.

**Card game.** The strongest agreement, including on what is missing. Both chose `turns`; both weighed `rounds` beside
it because a deal is a round, and dropped it for the same reasons (a fixed count, steps that everyone takes at once
against a clock, no way for a rule to end a round); both glanced at the `cards` world kind and
were misled by its name. Both invented one state piece taking `hand: 5`, the same two actions, the same `resolve`
line, `Action.choose` with `Ctx.choice` under those exact names, and an `extend` overload that adds state. They differ
in:

- The shape of the piece each had to invent (fixed piles and string ranks, or named piles and number ranks).
- Game design: what a disconnected seat does (draws, or is passed), what the apple means (nothing, or a pass), and
  whether a latecomer is dealt in at once (`seat`) or waits (`lobby`).

**What this says.** The spine is the obvious part: nobody picked a different one, and nobody seriously wanted to.
The differences are (1) optional manifest lines, (2) two homes for one rule, (3) holes that one twin escaped and the
other built around, and (4) honest design choices. Only (2) and (3) are the surface's doing. v2 closes (3) and leaves
(2) open on purpose (open item 15).

## 4. Escapes

**35 declarations, 18 needs. v2 answers 12 needs with a typed piece (25 declarations) and 5 with a stated default (5
declarations), and leaves 1 out (the race's 5).**

| # | Need | Decl. | Who | In v2 |
|---|---|---|---|---|
| A | A card table: hidden hands, public counts, a server shuffle | 6 | card-a (`deck`, `Deck`, `Basics.suit/rank`), card-b (`cards`, `Cards`, `Card`) | `deck()`, `Deck`, `Card` |
| B | `turns` cannot run one of my actions on a timeout, or say what a disconnected seat does | 3 | card-a (`idle`), card-b (`away`, `onTimeout`) | `Turns.onTimeout` takes an action's name; `Turns.away` |
| C | One act that carries a second pick ("play this eight and name spades") | 4 | card-a, card-b (`Action.choose`, `Ctx.choice`) | Added under those names |
| D | A patch that adds Room state | 2 | card-a, card-b (`extend` overload) | `extend` infers the added state |
| E | A rule cannot tell which step is running | 2 | trivia-a, trivia-b (`Ctx.step`) | `Ctx.step`; and a step's `interpret` now holds for everyone in play, which removes the cause |
| F | Pick up a thing lying in the world, safely when two reach it at once | 2 | scroller-a, scroller-b (`fx.take`) | `fx.take`; and `side-view` now takes a touched item by itself |
| G | Respawn at the traveler's own last checkpoint | 1 | scroller-a (`core.respawnAt`); scroller-b built a shared one by hand | Default of `side-view`. No key. |
| H | What a destroyed choice card means to its poll | 1 | trivia-b (`Rounds.broken`); trivia-a assumed | Stated on `poll`: it is out. No key. |
| I | A lobby with a join code | 1 | party (`join`) | Stated on `RoomOpts`: every Room has a code and a link. No key. |
| J | What a round's clock means under `wonBy` | 1 | paintball (`Rounds.timeout`) | `Rounds.onTimeout` |
| K | Waive a verb's cost, so paint does not burn real bullets | 1 | paintball (`free`) | `free` |
| L | Read what a container holds | 1 | survival (`Basics.contents`) | `Basics.contents` |
| M | What one tick of a condition does | 1 | survival (`ticks`) | `Condition.confers`, as data |
| N | A creature that hits back | 1 | adventure (`ThingDef.takesTurns`) | Default of the `text` world. No key. |
| O | Show health in steps without changing any rule's units | 1 | adventure (`Hud.health`) | `Hud.health: { steps, lost }`, typed |
| P | Come back as you left | 1 | adventure (`Core.reenter`) | Stated for every kept Room, from `v0:D57`. No key. |
| Q | Word the refusal of one of my own actions | 1 | adventure (`Action.refusal`) | `Action.refusal` |
| R | A top-down world of driven bodies: the kind, a course, a standing, two motion effects | 5 | race | Left out |

Pente and the hub needed nothing. The hub names three near-misses (`hub/NOTES.md (c)`); two are answered by
sentences added to `hall`, and the third is open item 3.

**Left out, and why.** Each is Claude's call.

| Left out | Asked by | Why | Brought back when |
|---|---|---|---|
| The top-down kind, `Course`, `place`, `fx.boost`, `fx.spin` | race | One game, outside v0's suite and the build order (ruling R6). The test it was there for passed in one sense: the kind, the effects and the field were added by declaration, and `rounds`, `interpret`, `confers`, `legend` and `zone` carried over unchanged. | The first driving or top-down game |
| State with an owner, in general (or a list-valued metric) | card-a, card-b | `deck()` covers what was measured. The general form needs its own visibility design. | The first hidden-information game that is not cards (tiles, secret roles) |
| A deal as a round: `rounds` with no count, ended by a rule | card-a, card-b | It would give the card game a second plausible spine, and both authors converged without it. | The first `turns` game that needs the late-join boundary |
| A metric kind that holds a place | scroller-a, scroller-b, adventure | Both concrete needs (G, P) became defaults. | A per-traveler place that is neither a respawn point nor "where I stood" |
| Keep or set the turn (`fx.again`) | card-a, pente | Nobody had to escape for it. | The first game with a two-step turn |
| Scoring as data (`score: 'speed'`; votes become points) | trivia-a, trivia-b, party | One one-line rule each, and it is the game's own. | Three games write the same line |
| "Used up on touch" on a thing | scroller-a, scroller-b | One `fx.remove`, now that a rule adds to the conferral. | — |
| A rule that stands in front of the base's (`{ before }`); a way to widen a target list | paintball, card-a, card-b | Not purely additive in the cases seen: each patch also changed the base's test. | A second game restates a rule for this reason |
| A sentence of help on a meaning or an action | trivia-a, pente | The rulings already give the door a dry run of the rule (gap 17). | The dry run proves not to be enough |
| `visible: 'nobody'` | hub | `fx.onceEach` removed its only use. | A second bookkeeping metric |
| Renaming the `cards` kind and `'alternate'` | card-a, card-b | `cards` is fixed by ruling row 15; its comment now says it is not playing cards. `'alternate'` keeps its word and gets a comment that it means seat order. | Open item 5 |
| Names of the game's own zones, kinds and step ids checked by the compiler | scroller-a, party | Needs a third type parameter on every rule type (`SURFACE.md` §5 already declined it). | Open item 6 |

## 5. Remaining friction

**Twelve of thirteen report the same thing: names are plain strings that nothing checks. v2 closes two small lists;
the rest waits for the shared libraries to exist.** Ordered by how many sketches hit each, after v2.

| # | Friction | Hit by | State after v2 |
|---|---|---|---|
| 1 | Ids nothing checks: items, pieces, materials, cue names, piece options, conferrals, zones, step ids | 12 (all but race) | HUD modules and stock messages are now checked. The rest are still strings. Open item 6. |
| 2 | A text player against a clock that never waits | 11 (all but card-b, adventure) | Not a surface matter. Ruling R5 stands; open item 10. |
| 3 | A rule written as a function is invisible to the door and to the command list (a command is offered that will be refused; the door cannot say what the apple does, or what dying costs) | 8 (trivia-a, trivia-b, pente, survival, card-a, party, race, hub) | Less code to hide: stock `strike` and `eliminate`, `Condition.confers`, outcome defaults. The rest needs the dry run. Open item 9. |
| 4 | A patch cannot reach inside a function, a map or a scalar: a target list is replaced whole; a rule cannot go in front of the base's; a new thing is placed by counted cell; `teams: 2` is silently replaced by `teams: { … }`; a step is four levels down | 8 (card-a, card-b, paintball, pente, scroller-a, scroller-b, trivia-a, party) | Unchanged, except that `interpret` now takes `{ also }` in `game()` too. |
| 5 | Who sees which line: a private "Wrong." beside a public score that moves; a drawn card; a megaphone announced | 5 (trivia-a, trivia-b, card-a, card-b, party) | One rule stated in the header. Sealing the score until a reveal is open item 8. |
| 6 | Amounts the author cannot see: what library spikes cost in hearts, what poison drains | 4 (scroller-a, scroller-b, survival, adventure) | A Game can now state a condition's amount (`confers`). Library values stay invisible until the loader prints them. |
| 7 | A rule sees the Room before its own effects ("going out" is `hand.length === 1`) | 3 (pente, card-a, card-b) | Stated on `Rule`, with the way round it (`fx.raise`). No new piece. |
| 8 | Two homes for a step's rules and meanings | 3 (trivia-a, trivia-b, party) | Kept. Open item 15. |
| 9 | How a translated amount rounds on a small scale (a pistol's 30 on a ceiling of 1; a drain of 2 on three hearts) | 3 (paintball, scroller-a, scroller-b) | Open item 7. |
| 10 | Arriving with 0 health: the hall warns and cannot heal; a real-health Game eliminates on entry and the respawn is a free heal | 2 (hub, survival) | Open item 3. |
| 11 | Room-only things are second class: no verb of their own, cannot be named in `drops` | 1 (adventure) | Unchanged. |
| 12 | `rounds` prints "score 3" where a racer wants "1st" | 1 (race) | `Outcome.ranks` can now hold a tie. The label is unchanged. |

## 6. What v2 changed

**Ten more exported names (43 to 53), one more top-level key (29 to 30), two more effects (24 to 26), two more
context fields (9 to 11), and about 30 defaults written down. No name was renamed or removed; two open-ended maps
(`hud`, `messages`) were closed.**

Changes are marked `v2:` in the file, and `diff threshold.d.ts threshold.v2.d.ts` shows every one. Rows 1 to 18 change
a type; rows 19 to 30 state a default and add no name. v2 type-checks by itself under `--strict` and under the
repository's `noUncheckedIndexedAccess`. In `_proof-v2/mistakes/`, 28 deliberate mistakes are each reported.

| # | Change | Reason |
|---|---|---|
| 1 | `turns?: 'alternate' \| Turns`. `Turns.onTimeout` may name one of `actions`; `Turns.away` says what a disconnected seat's turn does (default `'pass'`). | Escapes B. Three of card-b's eight escapes patched `turns` (`card-game-b/NOTES.md (b)2`). |
| 2 | `deck()`, `Deck` (`hand`, `top`, `card`, `deal`, `draw`, `discard`), `Card` (`suit`, numeric `rank`). | Escape A. Number ranks, because card-a needed a `points` method only for want of arithmetic. |
| 3 | `Action.choose` and `Ctx.choice`. | Escape C: both authors, same two names. |
| 4 | `extend` infers state a patch adds; a key the base has keeps its type. | Escape D. A guard was needed: without it `state: { cards: 5 }` passed (found by `_proof-v2/mistakes`). |
| 5 | `Ctx.step`. A step's `interpret` holds for everyone in play, not only "who can still act". | Escape E. Both authors named the clause as the cause (`trivia-a/NOTES.md (e)`, `trivia-b/NOTES.md (e)`). |
| 6 | `fx.take(who, thing)`: not applicable, silently, if the thing no longer lies there. | Escape F. Silent, because both wanted quiet for the loser of a coin. |
| 7 | `Basics.contents`. | Escape L. Adventure also could not read what a traveler carries. |
| 8 | `Condition` is a named type, with `confers`: what each tick confers on its holder, in the Game's units. | Escape M, and three more could not state an amount (scroller-a, scroller-b, adventure). Data, so the door prints it. |
| 9 | `free?: string[]`. | Escape K. See open item 2. |
| 10 | `Rounds.onTimeout: 'most-standing' \| 'draw'`. Named like `Turns.onTimeout`. | Escape J. |
| 11 | `Action.refusal`. | Escape Q. |
| 12 | `Hud` is closed: the stock modules, plus one per metric of the Game. `health` takes `{ steps, lost }`. | Escape O; and a misspelt module is now a type error (it passed under v1). |
| 13 | `Messages`: the stock messages as a closed list. | Adventure knew four ids and could not see the rest. |
| 14 | A `Meaning` may be `{ also: rule }`. Stock gains `'strike'`. | Survival restated the stock heal to add to it. Both trivias wanted the word. |
| 15 | `Outcome.ranks` may hold a tie. | Race: a dead heat had no form. |
| 16 | `fx.onceEach(who, …)`. | `fx.once` is per Room; the hub spent three declarations on one welcome, and adventure wanted a per-traveler trap. |
| 17 | `Board.rays` returns tuples (`Cells<N>`). | Pente failed with 5 errors under the repository's own compiler flag. |
| 18 | `Teams`, `RoomOpts`, `Turns`, `Condition` are named types. | Three authors could not add to an inline type from `ESCAPES.d.ts` and had to add a top-level key. |
| 19 | **A rule in `on` always adds**: to a spine's own behaviour and to a thing's `confers`, as well as to the core moments. | Scroller-a asked whether a touch rule replaces a conferral; v1 answered only for the five core moments. |
| 20 | `side-view` by itself: a touch confers; a touched item is taken; a bonk is a blow; a fall eliminates; each traveler respawns at their own last checkpoint. Touch is raised once per contact. Legend things get a kind and an id (`coin-3`); `on` tables may key by zone. | Escapes F and G. Both authors wrote the same three rules and asked for exactly this. |
| 21 | `poll`: a choice is a card Thing (kind `card`); a destroyed card is out; `right` / `wrong` are raised at the pick, to the picker alone; a right pick finishes the picker. `reveal` paces itself. | Escape H. Both trivias kept a `solved` flag for the fourth point and guessed the rest. |
| 22 | `rounds`: what a new round resets; it raises `round`; every spine raises `start`; what `count` defaults to. | Paintball, card-a, card-b and trivia-a each looked for a boundary to hang a rule on. |
| 23 | Unasked `damage` is a blow on a thing that has no health, in every Game. Stock `eliminate` leaves a crate alone. `weigh` multiplies, once per poll. A refused use does not spend the item. | The first restates ruling R3, which v1's comment had narrowed to "wherever health applies"; both trivias then wrote a rule for the owner's own example, a card that can be shot. The second makes paintball's one rule data. |
| 24 | `core`: a data `resolve` defaults its outcome to what its test says; `'forfeit'` with more than two seats; `rounds` with vitality eliminates to `'spectate'`; a returner to a kept Room resumes as they left. | Both scrollers wrote `winners: 'everyone'`; both card authors asked about forfeit; both trivias wrote `'spectate'` for fear of a contradiction; escape P. |
| 25 | `turns`: an item use is the turn's one act; the two timeout words are explained. | Pente and both card games relied on the first unstated. Pente read `'forfeit'` two ways. |
| 26 | `text`: actions are raised after the move; reach is the same place; a creature answers each act in its place with a blow; a carried Room-only thing drops when its carrier goes. | Escape N, and adventure's (d) list. |
| 27 | `hall`: the door offers a choice of Room; the notice opens a list. `cards`: shows what the main world shows; "not playing cards". Rooms have a code and a link. | Hub's near-misses; escape I; both card authors were misled by the name. |
| 28 | `teams.friendlyFire` (default, and that it stops a rule too); `prize` is one each; a loaner is ready to use and goes back when its holder leaves; `'team'` tint is the actor's. | Paintball's (d) list; survival's loaner in a Room that never ends. |
| 29 | `Ctx`: who is `who` and who is `target` when a thing or a condition confers; the scale of `amount` where vitality is `na`. | Race wrote every rule against a guess. |
| 30 | Smaller: `Cue.text` fills `{who}`; `fx.cue` looks in `cues`; `fx.give` against `fx.move`; triggers are checked on entry; a key that names a library piece is that piece; who sees a printed line. | One or two sketches each. |

Two things v2 could not fix, both found while testing it and both recorded in `_proof-v2/mistakes/`:

- **A gap, in v1 as well.** Inside `game()`, a rule written without its context (`() => [fx.patch({ … })]`) is
  type-checked before the Game's state type is known, so a misspelt state key passes. `SURFACE.md` §2 lists "a
  misspelt state key in `fx.patch`" as caught; in `game()` that holds only for a rule written `c => …`.
- **A false alarm, new in v2.** Inside `extend()`, the same shape of rule patching a key that the same patch adds is
  reported as an error. Writing `c => …` clears it. The alternative was to let every such rule in a patch go
  unchecked, which v1 did not; I chose a loud wrong error over a silent miss.

## 7. What the framework must build, per spine

**Seven spines in ruling R6's order, then what every spine shares. Each line is a promise the surface makes on a
game's behalf; a game author writes none of it.**

Source for each line: `threshold.v2.d.ts`, plus what the transcripts assumed and no author wrote.

### rounds

Flow
- [ ] A lobby that waits for the `players` minimum; the stage shows the Room's join code; past the maximum an arrival watches.
- [ ] `start` raised once when play begins.
- [ ] Per round: reset `renew` metrics, clear marks, bring back whoever was out, raise `round`; then the steps in order.
- [ ] The round counter (`c.round`, from 0) and `c.step` (the running step's id; `''` outside one).
- [ ] `count`: one per entry of `each`; with `bestOf`, as many as it takes; otherwise 1.
- [ ] `each` in order, or `{ draw }`: drawn by the server without repeats. The entry fills a step's unset `question`, `choices` and `right`, and reads as `c.entry`.
- [ ] The late-join boundary: a latecomer watches, then joins at the next round.
- [ ] `bestOf` and `wonBy` (`last-standing`, `last-team-standing`); a round clock (`lasts`) and `onTimeout` (`most-standing`, `draw`; a drawn round is replayed).
- [ ] After the last round: ranked by score, the results screen, rematch.

Clocks
- [ ] A clock per step (`lasts`), stamped into `c.left` when an action arrives. No default clock.
- [ ] A step ends when its clock does, when nobody can still act, or when `until` holds.

Steps
- [ ] `bare`: waits; passes whatever is raised to `on`.
- [ ] `ask`: a private text entry on each traveler's own surface; the question from the step, the entry or `{ draw }`; `accept` (a rejection goes to the author alone, who may try again); answers sealed until a reveal; raises `answer`; "n of m answered".
- [ ] `poll`: choices from a list, the entry, or an earlier `ask` (shuffled, unsigned). Each choice is a card Thing (kind `card`, id `A`…, name = its text) made `of` a material, so an item can be aimed at it; a destroyed card is out and picks on it stand.
- [ ] `poll` with `right`: raises `right` or `wrong` at the pick, tells the picker alone with the cue of that name, and finishes a right picker.
- [ ] `poll` without `right`: raises `pick` (target = the author, amount = the weight).
- [ ] `poll` options: `notOwn`; `costs` (spend per pick, pick again while it lasts, never the same card twice, the stock "none left" refusal); `audience` (a watcher's weight); stock `weigh` (multiply the user's pick once).
- [ ] `reveal`: shows answers, who picked what and the right choice, on the stage and as text; raises `shown` once per answer; one beat per answer with the `shown` cue, unless `lasts` is given.
- [ ] A step's own `on`, and its own `interpret`: in force only while the step runs, for everyone in play; outside it the use gets the can't-use message and the item is kept.

Core answers
- [ ] enter: lobby, latecomers as above · exit: leave, score kept · eliminate: na (`spectate` once vitality is written) · acquire: na · vitality: na · resolve: by score or the `bestOf` winner · Room kept until empty.

Drawing, HUD, controls
- [ ] The stage layout: question, choice cards, clock, "round n of m", scoreboard, the reveal table. Public state only.
- [ ] Each traveler's own surface: their prompt and input, their own metrics. With no stage connected, the public view too.
- [ ] `pieces.card` options and the card material's look and reactions.
- [ ] HUD modules: round, clock, score, one per metric (honouring `visible: 'owner'`), inventory.
- [ ] A tap target per choice; a text box for `ask`; a control per item verb that has a meaning now.

Text view and commands
- [ ] A header (round, step, clock); the question and lettered choices; a line of the traveler's metrics; what they carry.
- [ ] Commands: the step's key or `label` plus a choice or text (`guess saturn`, `write …`); item verbs; `inventory`, `help`, `leave`. Listed only when possible.
- [ ] The clock on every prompt; progress lines; the reveal block; the score table.

### text

World
- [ ] Places with text and exits. `look`, `go <direction>`, `examine <thing>`, `take`, `drop`, `inventory`.
- [ ] Things placed `at` a place; a thing with no `at` is out of the world until `fx.place` puts it there.
- [ ] `item` things: taking one moves the real item into the real inventory ("it leaves with you"). `take: true` things: carried here only; dropped where their carrier stood when the carrier leaves or is eliminated.
- [ ] Raises `arrive` (target = the place), `take` and `drop`, each after the move; `on` tables keyed by place or thing.
- [ ] Things with `health`: hurt, healed and eliminated like a traveler; `drops` left where they fall.
- [ ] A creature (`health` and `confers`): answers each act a traveler makes in its place with a blow on that traveler, read through `interpret`. Looking and examining are free.
- [ ] Reach = the same place, for `target` and for item uses.

Actions
- [ ] `target`, `holding`, `when`, `choose` and `refusal` on an action; the command is listed only when its target is in reach and its `holding` is carried.
- [ ] Stock refusals, each rewordable through `messages`: `noExit`, `notHere`, `notHolding`, `notATarget`, `cantUse`.

Core answers
- [ ] enter: any time, at `start`; a returner to a kept Room as they left · exit: leave · eliminate: back to the hub · acquire: inventory · vitality: `WRITE IT` · resolve: when a rule returns `fx.resolve` · Room kept until empty.
- [ ] A condition's default pace here is one tick per act of its holder.

Drawing, HUD, text
- [ ] The world drawn as text in the page (`v0:D42`); HUD modules beside it: health (and its `steps` form), conditions, inventory.
- [ ] The text client prints the same: place, things here, who is here, exits, the status line, the commands possible now.
- [ ] Built with it (ruling R6): the text client itself, and a flat hub.

### turns + board

Turns
- [ ] Seats: `players` as one number is that many seats and the rest watch; `enter: 'seat'`; seat order; `who.opponent`.
- [ ] Only the seat on turn may act (`notYourTurn`). One accepted act ends the turn: an action, or an item use that has a meaning here. Looking, the inventory and help are free.
- [ ] `start` raised when play begins.
- [ ] A turn clock (`lasts`, `c.left`); `onTimeout`: `pass`, `forfeit` (the match), or one of the Game's actions done for the seat.
- [ ] Disconnect grace, then `away`: `pass` (default), `wait`, `forfeit`, or an action done for the seat.
- [ ] `exit: 'forfeit'`: the leaver is out and ranked last; the others play on; a seat left alone wins.
- [ ] resolve is `WRITE IT`. The data form names its winner from its test. A function is asked after every applied action with the state that action left and `who` = the actor.
- [ ] The outcome: `winner`, `winners`, `ranks` (ties allowed), `because`, `at`.

Board
- [ ] `board(columns, rows, { stones })`: state, drawing, tap targets and a text grid at once.
- [ ] Cells are Things (kind `cell`, id `J10`). `empty`, `heldBy`, `at`, `rays` (eight directions, as tuples), `line`.
- [ ] `put` (fails on a taken cell) and `clear`, each printing itself ("places a stone on J10", "J11, J12 cleared").
- [ ] A material per seat's stones; a blow on a stone is decided by its material.
- [ ] Target lists from a function drive taps, highlights, refusals and `place <cell>`; `Meaning.target` does the same for an item (`shoot <cell>`).
- [ ] A default camera rig and the named `orbit`; `Outcome.at` marks the winning line for the `resolve` cue.

Core answers, HUD, text
- [ ] enter: seat · exit: forfeit · eliminate: na · acquire: na · vitality: na · resolve: `WRITE IT` · Room kept until empty.
- [ ] HUD: turn, clock, one per metric, inventory.
- [ ] Text: the board print, whose turn it is, the last move, commands with their legal targets (or a count when there are many).

Deck — typed now, built with the first card game; not in v0's suite
- [ ] 52 cards: a draw pile, a discard pile, a hand per seat. The server shuffles.
- [ ] A hand shows its faces on its holder's surface and text view only; everyone else, and the stage, see backs and a count, and the top of the discard pile.
- [ ] The first deal happens when play begins; a seat taken later is dealt in at the next `deal()`; a leaver's hand goes under the draw pile.
- [ ] `hand`, `top`, `card`, `deal`, `draw` (remaking the draw pile from the discards when it runs dry), `discard`.
- [ ] One effect, two lines: "You draw the six of clubs" to the holder, "Pip draws a card" to the rest.
- [ ] Target highlights inside a hand reach its holder only.
- [ ] `choose`: a second pick after the target, as taps and as a second word (`play 8H spades`).

### sideView

World and bodies
- [ ] A map of character rows (rows may differ in length) and a legend: a character is a library piece by name, or a `ThingDef`. More things by `at: [col, row]`.
- [ ] Each legend thing gets a kind (its piece or item, else its zone, else its character) and an id (`coin-3`, in reading order).
- [ ] Bodies that run and jump, `avatar.airJumps`, collisions, the tick loop.
- [ ] A flat camera over the 3D scene (`v0:D6`); keys, and on-screen controls for phones (`v0:D22`).
- [ ] Library pieces: floor, block, spikes (which confer damage, translated to the Game's units), flag, door; materials such as brick.

Raised actions, and what the spine does about each
- [ ] `touch`, once as contact begins: the thing confers what it `confers`; an `item` thing is taken. Of two travelers reaching one item in a tick, one gets it and the other gets nothing, silently.
- [ ] `bonk`: a blow on the thing; its material decides.
- [ ] `fall`: eliminates.
- [ ] A traveler who touches a thing zoned `checkpoint` respawns there from then on, each by their own; otherwise at `spawn`.
- [ ] `on` tables keyed by id, kind or zone; a rule there adds to the above.

Core answers
- [ ] enter: lobby, then at spawn; a late arrival drops in at spawn · exit: leave · eliminate: respawn, refilling borrowed health · acquire: inventory · vitality: `WRITE IT` · resolve: `WRITE IT` · Room kept until empty.
- [ ] `everyoneAt: 'exit'` as a win test, with "waiting for: Bo".
- [ ] Real items placed in the map are created once per Room, and the door counts them.

HUD, look, text
- [ ] HUD: health (a `hearts` style; `ceiling`), conditions, score, inventory. `look` flavors (`8-bit`). Cues: jump, hurt, pickup, break.
- [ ] Text: the level as named things with distance and direction, above and below; `go to <thing>`, `left`, `right`, `jump`, `stop`; the goal line; an event feed between commands.
- [ ] `go to` has to cross gaps and deal with hazards, or a text player cannot play (open item 10).

### hall

- [ ] A walkable room with a door for every listed Game, or for each id in `doors`.
- [ ] A door: the door card (below), a warning built from the destination's triggers and this traveler's metrics, a confirmation, travel.
- [ ] Where a Game has several Rooms: join one, start one, or watch.
- [ ] A sealed door for a Game that failed to load, saying why. A corner notice that opens the list of server warnings.
- [ ] The three powers in `needs`, granted by the Realm owner: the Game catalogue, travel, server status.
- [ ] `features: ['exchange']`: offer, counter-offer, both confirm, an all-or-nothing swap, "does not fit".
- [ ] The `cards` kind for `views.phone`: the same doors and travelers as a flat grid; tapping one is walking up to it.
- [ ] Core answers: enter any time (a returner where they last stood) · exit: leave · eliminate: na · acquire: inventory · vitality: na · resolve: na · one Room, kept forever.
- [ ] Text: the doors with their live Rooms, who is here, `go <door|traveler>`, `examine`, `notice`, `enter`, `offer`, `withdraw`, `confirm`, `cancel`.
- [ ] A flat hub comes first, with `rounds` and `text` (ruling R6); the walkable hall after `sideView`.

### firstPerson — typed now, built after v0's suite

- [ ] A square world of `size`; things scattered by `count` from the Room's seed.
- [ ] Containers with `holds` (a loot table the server rolls), refilled `every`; piles where something is eliminated (`drops`).
- [ ] Creatures: `health`, `confers`, back after `every`; they come for travelers and confer on contact.
- [ ] A camera through the traveler's eyes; move, look and aim; an item use arrives with the aimed thing as its target. Raises `touch`.
- [ ] Core answers: enter any time, where you last stood · exit: leave · eliminate: respawn (with real health, `on.eliminate` says what they wake with) · acquire: inventory, capped by `limit` in kg or L · vitality: `WRITE IT` · resolve: na · Room kept forever, so health is real by default.
- [ ] Container items (a wallet, a backpack); `contents`; loaners.
- [ ] Text: `look` with distance and bearing, `go to`, `aim at`, `take`, `drop`, `use`; an event feed that reports what approaches.

### arena — typed now, built after v0's suite

- [ ] A library layout with team bases and named cover (names a text player can point at).
- [ ] Teams: balanced on entry, a colour each, outcomes per team, `friendlyFire` (when off, a conferral aimed at a teammate is refused before any meaning runs).
- [ ] With `rounds`: out until the next round; every body back at its base each round; marks cleared each round.
- [ ] `fx.mark` with a `'team'` tint (the actor's team); `items.lend` (ready to use) and `items.prize` (one for each winner); `free` verbs.
- [ ] Core answers: as `sideView`; with `rounds`, enter, eliminate and resolve come from `rounds`.
- [ ] Text: `go <cover>`, `aim <name>`, `shoot`; a feed for watchers.

### Shared by every spine

Items
- [ ] One definition per item: tags, affordances (a verb and what it confers), dimensions and mass. The verb owns its mechanics.
- [ ] Unasked meanings in every Game: `damage` hurts a thing with health and is a blow on a thing without; `vitality` heals where health applies; a conferral named after an honoured condition afflicts it.
- [ ] `interpret`: a stock word (`hurt`, `heal`, `eliminate`, `strike`, `weigh`), a rule, either with `target` and `once`, or `{ also }`.
- [ ] `refuse` by verb, tag or item id, checked first. The can't-use chain: the Game's words, the item's own, `messages.cantUse`. A refused use does not spend the item.
- [ ] `free`: a use that spends nothing of the real item; the door says so.
- [ ] Real items come only from declared data: a placed `item`, `holds`, `drops`, `lend`, `prize`. A Realm cap per Game. A grant that cannot fit waits in the traveler's Realm mailbox.
- [ ] The inventory is always shown, in every Game, on every surface.

Metrics
- [ ] `int`, `budget`, `flag`; `start`, `range`, `scope` (`room`, `game`, `realm`, `shared`), `renew`, `visible`, `drift`.
- [ ] Built in: `health`, `height`, and a `score` per traveler per Room. Declaring a built-in is a type error.
- [ ] Health: `ceiling` and translation at the Game's edge, where zero means zero; the two modes, defaulted by how long the Room is kept.
- [ ] A HUD meter and a text line for each metric; own metrics named `<game>:<name>`.

Effects
- [ ] The 26 constructors in `Fx`. A list is applied all-or-nothing; each effect ends applied, not applicable or failed.
- [ ] `must`, `attempt`, `once` (per Room), `onceEach` (per traveler).
- [ ] Follow-ons run after the action commits: `fx.raise`, triggers, a condition's tick.
- [ ] Every applied effect prints one line, to whoever may see what it changed.
- [ ] `fx.patch` checked against the Room's state when it is applied (the compiler misses one case: section 6).

Conditions
- [ ] Dormant unless listed; `true`, `false`, or options: `endsOn`, `while` (a local condition), `pace`, `confers`.
- [ ] A clock that runs only where the condition acts. A HUD module and a text line.

Triggers and predicates
- [ ] Triggers as data, checked after every applied action and on entry. "Health reaches 0 → eliminate" comes with vitality.
- [ ] `When`: `everyone`, `anyone`, `everyoneAt`, for `until` and `resolve`.

Surfaces
- [ ] The stage: the Room's own screen, public state only, controls nothing. Each traveler's own surface is their one primary (`v0:U1`).
- [ ] With no stage connected, every surface shows the public view as well.
- [ ] `views` per kind of surface (`stage`, `phone`, `desktop`).
- [ ] The text client: the view, the commands possible now, one line per applied effect, a stream between commands.

The door card
- [ ] Name, blurb, players, and the six answers in words.
- [ ] Health: whether it matters, the ceiling, real or borrowed.
- [ ] What could be gained (placed items counted, loot tables, the prize) and lost.
- [ ] For each carried item: whether it works here and what it means: the stock word, or a dry run of the rule; "costs nothing here" for `free`.
- [ ] Conditions honoured here, and what each does per tick.
- [ ] Warnings for this traveler from the triggers ("you are at 0 health, which will…").
- [ ] The live Rooms.

The loader's printed table
- [ ] The six answers for each Game, and where each came from (the spine, or `core`).
- [ ] A refusal for a `WRITE IT` answer not written, for no spine at all, and for two pieces that contradict.
- [ ] Every name it could not resolve: an item, piece, material or cue id; an id in `things`, `doors`, `lend` or a `target`; an action in `on` that nothing raises; a timeout or `away` word that is not an action.
- [ ] The amounts a library piece or a condition brings, in the Game's units.
- [ ] The powers a Game needs; the cues and assets found by folder.
- [ ] A refused Game shown to players in the hub, with the reason (`v0:D50`).

Also, with nothing written by any game
- [ ] The lobby, results and rematch screens; grace for disconnects.
- [ ] Stock refusals with a reason built from names; the nine in `Messages` can be reworded, and an action can word its own (`refusal`).
- [ ] A control, a tap target, a key and a text command for every action, from what is declared.
- [ ] Assets by folder, with a `look` preference and a fallback per asset.
- [ ] Cues: stock ones, a Game's own under `cues`, each with a text line that fills `{who}` and `{target}`.
- [ ] Materials: a look and a reaction to a blow; a Game's re-mix.
- [ ] `extend`: objects merge by key; scalars, arrays and functions replace; `{ also }` appends; a patch may add metrics and state.
- [ ] Rooms: `keep`, `many`, `judge`; a join code and a link for each.

## 8. Open items

**Twenty things the sketches could not settle: five touch what the owner has decided or been asked, eleven are for
the planner, and four are deferred with a trigger.**

For the owner

1. **Ruling R1 is still flagged for his review** (`RULINGS.md`): printing the six answers is the weaker form of making
   each Game consider them. Round 2 adds one fact: all thirteen wrote their `WRITE IT` answers with no loader to insist.
2. **Does a Game that borrows health also borrow ammunition?** v2 adds `free` so a Game can waive a verb's cost; by
   default a paint shot still burns a real bullet, and a traveler with an empty pistol is not lent one. This sits
   close to `v0:D9` (no per-Game patches of an item) and ruling R4. Only paintball raised it.
3. **Arriving with 0 health.** The hall warns a traveler and cannot heal them (its vitality answer is `na`). A
   real-health Game eliminates them at the door, and the respawn is then a free heal. A third vitality answer
   ("shown and healable; nothing dies here") is one option.
4. **Who gets the public view.** Ruling R7 gives it to every surface only "with no stage connected". A player joining
   from another house, and every text client, cannot look up at that TV. This wants a setting per surface, not per Room.
5. **The name `cards`** for the placard layout misled both card-game authors. Ruling row 15 fixed it, so v2 keeps it.

For the planner

6. **Checked names.** Generate the ids of items, pieces, materials, cues, conferrals, rigs and flavors from the shared
   libraries into the declaration file, so a wrong id is a type error; decide what the loader does with one it cannot
   resolve (refuse or warn). Twelve of thirteen sketches report it.
7. **Rounding of translated amounts.** A pistol's 30 on a ceiling of 1 is 0.3; a poison tick of 2 on three hearts is
   0.06. The rulings say zero means zero and say nothing about fractions.
8. **Sealing.** Score added during a `poll` moves the public scoreboard before the reveal, which tells the Room who
   was right. Decide whether changes made in a sealed step show only at the next reveal.
9. **The dry run** (ruled under gap 17) needs a design: how the door words a meaning that is a function, and whether
   a command that would be refused is hidden.
10. **Text players and time.** What `go to` does about a gap or spikes; whether a named shot can miss; the Realm's
    clock allowance for text surfaces (ruling R5), which nothing yet implements.
11. **Order inside one tick.** Two touches raised by the world's own physics do not "arrive" (`v0:D55`). Seat order
    would give seat 1 every tied coin. Also: what `tick-start` judging means for a contested item and for follow-ons.
12. **Creatures.** v2 states a default for the `text` world (a blow per act) and for `first-person` (they come for
    you). The model behind both — when a creature acts, and whose fight it is when two travelers share a place — is
    not designed.
13. **`fx.patch` at run time.** The compiler misses a misspelt key in a rule written without its context (section 6).
    The server must check a patch against the state when it applies it.
14. **Small rules nobody could read off the surface:** what a rematch keeps (seats, scores, watchers); who starts a
    lobby; which Game a traveler lands in when two hubs are installed; whether `exchange` needs nearness; whether a
    step stays open for a player who could still act by using an item; the unit of the Realm's minting cap.
15. **One home or two for a step's rules.** `Step.on` and the Game's `on` say the same thing, and the trivia twins
    split on it. Removing `Step.on` would break three sketches and leave `Step.interpret` alone in the step.
16. **`fx.raise` and the letter of `v0:D53`** — carried from `SURFACE.md` §1, unchanged. v2 adds two more things a
    spine raises (`start`, `round`); both are declared pieces, as D53 asks.

Deferred, each with its trigger (section 4 has the full table)

17. A top-down world kind with a course and body-motion effects — the first driving game. With it: a typed place for
    a new kind to state its six answers, which an escaped kind could only put in a comment.
18. State with an owner, beyond `deck()` — the first hidden-information game that is not cards.
19. A deal as a round — the first `turns` game that needs the late-join boundary.
20. **A fresh author for v2's new parts.** `Turns`, `deck()`, `choose` and the stated defaults have been written
    against only by me. Before `turns` is built, have one agent that has seen neither round write the card game and
    the sidescroller against `threshold.v2.d.ts`, with the same brief and check script.
