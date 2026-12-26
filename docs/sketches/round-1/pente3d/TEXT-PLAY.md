# Text play — 3D Pente (personalized version)

An agent, `ash`, plays one match against a human, `wren`, through the text client. Lines starting with `>`
are what the agent types. Everything else is printed by the client. `[...]` marks places where this
document cuts the transcript short; the client itself would print those lines.

```
== Hub · realm "hearth" ==
You are ash. Health 100/100. Carrying: pistol, apple.
Doors:
  1. 3D Pente — 2 players, spectators welcome. 1 table waiting (wren).
  [...]

> enter 1

-- 3D Pente · table 1 --
Health does not matter here. Nothing can be picked up here.
Leaving a match you are seated in forfeits it.
You take seat 1. Your stones: marble (X). wren has seat 2: glass (O).
Board: 19 x 19, columns A-S, rows 1-19. Empty.
Turn: ash (you). Clock: 30s. Captures: ash 0, wren 0.
Commands: place <empty point> | inventory | draw <item> | look | help | leave

> place J10
ash places marble at J10.
wren places glass at K11.
Turn: ash (you). Clock: 30s.

> place K10
ash places marble at K10.
wren places glass at L11.
Turn: ash (you). Clock: 30s.

> place M11
ash places marble at M11.
wren places glass at L10.
Turn: ash (you). Clock: 30s.

> place J11
ash places marble at J11. Removed: K11, L11. Captures: ash 1, wren 0.
wren places glass at N9.
Turn: ash (you). Clock: 30s.

> place I10
ash places marble at I10.
wren places glass at N8.
Turn: ash (you). Clock: 30s.

> place H10
ash places marble at H10.
wren places glass at G10.
Turn: ash (you). Clock: 30s.

> look
     A B C D E F G H I J K L M N O P Q R S
19   . . . . . . . . . . . . . . . . . . .
18   . . . . . . . . . . . . . . . . . . .
17   . . . . . . . . . . . . . . . . . . .
16   . . . . . . . . . . . . . . . . . . .
15   . . . . . . . . . . . . . . . . . . .
14   . . . . . . . . . . . . . . . . . . .
13   . . . . . . . . . . . . . . . . . . .
12   . . . . . . . . . . . . . . . . . . .
11   . . . . . . . . . X . . X . . . . . .
10   . . . . . . O X X X X O . . . . . . .
 9   . . . . . . . . . . . . . O . . . . .
 8   . . . . . . . . . . . . . O . . . . .
 7   . . . . . . . . . . . . . . . . . . .
 6   . . . . . . . . . . . . . . . . . . .
 5   . . . . . . . . . . . . . . . . . . .
 4   . . . . . . . . . . . . . . . . . . .
 3   . . . . . . . . . . . . . . . . . . .
 2   . . . . . . . . . . . . . . . . . . .
 1   . . . . . . . . . . . . . . . . . . .
X = ash (marble), O = wren (glass).
Turn: ash (you). Clock: 21s. Captures: ash 1, wren 0.

> inventory
pistol   weapon   shoot (damage 30): usable here
apple    food     consume (vitality +20): can't use that here
Clock: 17s.

> draw pistol
You draw the pistol.
shoot: pick one of G10, L10, N8, N9. Using it ends your turn.
Clock: 14s.

> shoot L10
ash shoots L10. The glass stone shatters.
Turn: wren. Clock: 30s.
wren's clock runs out. wren's turn is passed.
Turn: ash (you). Clock: 30s.

> place L10
ash places marble at L10.
Match over. Winner: ash. Captures: ash 1, wren 0.
Cue: glass-chime, rising-sparks at H10, I10, J10, K10, L10.
wren asks for a rematch.
Commands: rematch | leave

> leave
You are back in the hub. Carrying: pistol, apple.
```

## What the framework could have generated from the declarations

Everything in the transcript. Nothing in either `.ts` file was written for the text client.

- The door line (name, seat count, spectators) from `name` and `seats`.
- The entry notices: "health does not matter here" from `vitality: na`, "nothing can be picked up" from
  `acquire: na`, the forfeit warning from `exit: 'forfeit'`, the seat line from `enter: 'seat'`.
- The board print, its coordinates and the `X`/`O` glyphs from `grid(19, 19)`; the words "marble" and
  "glass" from the `stones` option.
- The command list from the keys of `actions`, with the phrase "empty point" from the `target` function
  returning `board.empty()`.
- The legal target list for `shoot` by calling its `target` function.
- "Using it ends your turn" from the turn manager's default rule.
- Each event line from the applied effects: `put` prints "places", `clear` prints "Removed", `destroy`
  prints the material's reaction word ("shatters"), `add` on a `score()` reprints the scores.
- The turn and clock lines from `turns`.
- "can't use that here" for the apple, because `consume` is not listed under `affordances`.
- The outcome line from what `resolve` returned plus the `score()` pieces.
- The cue line from the cue's asset names and the points its `at` function returned.
- The rematch prompt and the trip back to the hub.

## What the game had to supply by hand

Nothing, and the transcript shows where that falls short:

- **The reason for winning is never stated.** The client prints "Winner: ash" but not "five in a row" or
  "five captures", because `resolve` returns only `{ winner }`. The only hint is the cue line. Saying it
  would take a reason in the outcome (`{ winner, because: 'five in a row' }`) written by the game.
- **Captures read as "Removed: K11, L11".** The framework sees a `clear` effect and cannot know the game
  calls that a capture. A label on the effect, or naming the effect builder `capture`, would be by hand.
- **No rules summary.** `help` could list commands, but nothing declared says "bracket exactly two stones
  to capture them" or "five captures also wins". An agent that does not already know Pente would need a
  `rules` string from the game.
- **What `shoot` will do is not described until it is done.** The client can list targets and say the turn
  ends. It could dry-run the pure `do` function and print the effects it would return, which would close
  this gap with no work by the game.
- **The clock is in wall seconds.** The agent spent 16 of its 30 seconds on `look`, `inventory` and `draw`.
  A slow agent loses turns it never saw. Nothing in the game can fix that.
