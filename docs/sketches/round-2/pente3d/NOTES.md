# 3D Pente — notes

## Spine

**`turns: 'alternate'`**, with a `board(19, 19)` state piece.

Was it obvious? Yes, from both files. The brief says "turns let one seat act at a time". In the
declaration file the `turns` row of the core table (seat / forfeit / na / WRITE IT),
`Basics.opponent` ("the other seat in a two-seat Game") and `board()` with `stones` per seat,
`rays` and `line` come close to spelling this game out.

Did I seriously consider another? One, for about one reading: `turns` plus a `world`. "3D", "an
orbiting camera" and "shoots a stone" all sound like a space with bodies in it, and the only
place the file says how a shot finds its target is under `first-person` ("an item use arrives
with the aimed thing as its target"). I dropped it because no world kind is a tabletop, a board
is a state piece and not a `ThingDef`, `camera` is a top-level key that needs no world, and
`Meaning.target` gives a shot its legal targets without one. `rounds` was never a candidate:
nothing is simultaneous, and a rematch is stock, not `bestOf`.

## (a) Check lines

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/pente3d","tsc_errors":0,"plain_lines":29,"personalized_lines":11,"escapes":0}

Run I finished on (identical; no code changed after the first run):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/pente3d","tsc_errors":0,"plain_lines":29,"personalized_lines":11,"escapes":0}

## (b) Five biggest sources of boilerplate or friction

1. **The win check could not go where the move is.** A rule sees the board *before* its own
   `put`, so `place` cannot say "and if that makes five, resolve". The data form of
   `core.resolve` cannot express a board line, and cannot say "whoever met the test wins" (its
   outcome defaults to ranks by score). That left the function form, which the file tells me not
   to prefer.
2. **The capture is hand-built.** Bracketing is the one real piece of logic here: three lines
   over `board.rays`. `rays` is the right piece for it, so it is not an escape, but flanking is
   a common board mechanic and a reader has to decode `([x, y, z]) => foe, foe, mine`.
3. **Stone materials live inside the state initialiser.** To make the stones marble and glass,
   the patch rebuilds the board and restates `19, 19`. A look is being changed by replacing
   state.
4. **The pistol rule rests on behaviour nobody wrote down in my file.** "It costs the shooter
   their turn" appears nowhere in `plain.ts` as code; it follows from "an accepted act ends the
   turn". I added a comment so a reader would know. See (d) 1.
5. **Ids are guesses.** `'orbit'`, `'marble'`, `'damage'`, the cue key `'resolve'`, the cue's
   `visual` and `sound` names: all plain strings with no list to check against. I added a
   `materials.marble` re-mix only because I could not tell whether marble exists.

Smaller: `c.state.board` is written five times; `core: { resolve: … }` is two levels of nesting
for the one answer the spine makes every turns game write.

## (c) Escapes

**None.** Everything the game needed has a place in the surface as I read it. Two of those
readings are not proven by the file ((d) 1 and (d) 4). If either is wrong, each becomes an
escape: an "ends the turn" switch on an action or meaning, and a way for a rule to see the board
after its own effects.

## (d) Unclear, surprising, two ways to say one thing, type errors

Type errors hit: **none** — it compiled on the first run. I expected trouble comparing
`board.at(x)` (a `Thing`) with `c.who.opponent` (a `Thing<M>`), and destructuring a ray; both
passed.

Unclear or surprising:

1. **Does an item use count as the turn's "accepted act"?** `turns` says "only the seat on turn
   may act; an accepted act ends the turn". I read a shot as an act, so the turn cost is free and
   an off-turn shot gets "not your turn". If uses do not end turns, my must-include feature is
   broken and there is no effect to end a turn with. The reverse game (eat an apple, keep your
   turn) has no way to say so either.
2. **`onTimeout: 'pass' | 'forfeit'` has no comment and no stated default.** My assignment says
   the timer "forfeits the turn". I chose `'pass'`, reading `'forfeit'` as losing the *match* by
   analogy with `core.exit: 'forfeit'`. The option name collides with the plain-English request.
3. **`turns` is `'alternate'` or an options object, never both.** The patch replaces
   `'alternate'` with `{ lasts, onTimeout }` and I assume the order is still alternating.
4. **What does the `core.resolve` function see?** "Asked after every applied action": I assume
   `c.state` is the state after that action and `c.who` is the one who acted. Neither is stated.
   Is it also asked after a timeout?
5. **Does `damage` mean anything unasked when vitality is `na`?** "Unasked, wherever health
   applies, `damage` means 'hurt' (on a thing with no health: fx.strike)". Under `turns` health
   does not apply, so I read it as "no meaning"; but the parenthesis could mean a stone gets
   struck anyway. I wrote `interpret.damage` regardless, because I need the target list.
6. **A shot's target is a cell, not a stone.** `heldBy` returns cells. Whether `c.target.is('glass')`
   reads the stone's material is not stated.
7. **`Meaning.target` returning an empty list** (the opponent has no stones yet): I assume the
   use is not offered and prints can't-use.
8. **The default camera for `turns` is unknown**, and `'orbit'` is the only rig named. Whether
   plain is drawn in perspective — the "3D" in the name — rests on a default I cannot see.
9. **`board.rays`: "each direction where they fit"** — I assume eight directions. `board.line`
   returns one line; which, if two exist, is not stated (harmless here).
10. **Patching `state` with a fresh `board(…)`**: "objects merge by key" applied to a Board
    object is hard to picture. I assume the new board replaces the old.
11. **The `resolve` cue also plays on a draw.** A win flourish cannot be keyed to "somebody won".
    On a capture win there is no line for `Outcome.at`. Whether `Cue.text` fills `{who}` is not
    stated, so I wrote none.
12. **Rematch**: who moves first, and whether seats swap, has no knob. I did not need one.
13. `c.amount` (30) is unused: any hit destroys a stone. That felt correct, not a gap.

Two ways to say one thing:

- **Captures: own metric or built-in `score`.** With `score`, `resolve: { when: { anyone: {
  metric: 'score', atLeast: 5 } } }` works as data, but five-in-a-row then needs a second
  mechanism and `resolve` takes only one form. I chose a `captures` metric and one function.
- **Ending the Room: `fx.resolve` in a rule, or `core.resolve`.** For a board game the rule
  form means a `fx.raise` and a follow-on rule, to see the placed stone.
- **Destroying a stone: `board.clear`, `fx.strike`, `fx.remove`, `fx.eliminate`.** I chose
  `clear`. `strike` defers to the material, so glass would shatter and marble would not, which
  makes the personalized game unfair between seats.
- **Stone materials: `board(…, { stones })`, or `pieces: { board: { stones } }`.** The second
  type-checks (`Record<string, unknown>`) and would not restate the board, but it is a guess.

## (e) What I would change

- A data form for board wins, and "the one who met the test wins" as the default outcome of an
  `anyone` test. Then: `resolve: [{ line: 5 }, { anyone: { metric: 'captures', atLeast: 5 } }]`,
  the door could print how to win, and `plain.ts` loses its only non-rule function.
- A flanking helper on `Board`, e.g. `flanked(cell, who, 2)`: the bracketed groups a stone at
  `cell` would take. Or let a rule see the board after its own effects.
- Say which inputs end a turn, and give an action and a `Meaning` an `endsTurn` switch.
- Comment the two `onTimeout` words and state the default. Rename `'forfeit'` if it means the
  match.
- Move `stones` out of the state initialiser into presentation, typed, so a theme never touches
  `state`.
- List the known ids as unions that still accept any string: rigs, materials, cue keys,
  conferrals, stock messages.
- Cue keys for outcomes (`win`, `draw`), not only `resolve`.
- A line of help on a `Meaning` or an action, so the door and `help` can say "costs your turn".

## (f) Counts

- **Rule functions in `plain.ts`: 2.** `place.do` has 3 lines inside it (plus one comment);
  `interpret.damage.do` is one expression on its own line. So 4 lines.
- Functions that are not rules: 3. Two target lists (one expression each) and the
  `core.resolve` function (3 lines). All functions together: 9 lines.
- **Lines answering one of the six core things: 7** — the `core` block (5 of substance, 2 of
  braces), all for `resolve`. The other five answers come from the spine.
- **Lines in `personalized.ts` restating `plain.ts`: 1** — `state: { board: board(19, 19, …) }`
  restates the board and its size to change the stones. It also costs the `board` import.
