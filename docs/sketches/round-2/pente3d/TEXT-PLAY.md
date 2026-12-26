# 3D Pente — one round through the text client

Nothing here ran. This is what I expect the text client to print from `plain.ts`, and what an
agent (Ash, seat 1) types. Lines starting `>` are typed. The client prints all 19 rows of the
board each time; I cropped the prints to the rows that matter. `X` is Ash, `O` is Bryn.

```
> door pente3d
3D Pente — Five stones in a row wins. So does capturing five pairs.
  2 seats, the rest watch · turns alternate · Room kept until empty
  enter: take a free seat, else watch     exit: forfeit        eliminate: n/a
  acquire: n/a                            vitality: n/a        resolve: the game's own rule
  Your items here:   pistol — shoot works (damage: one of your opponent's stones)
                     apple  — can't use that here
  Nothing to gain. Nothing to lose.

> enter
You take seat 1 (X). Bryn takes seat 2 (O). Meg is watching.
Turn 1 — yours.
      F G H I J K L M
  12  . . . . . . . .
  11  . . . . . . . .
  10  . . . . . . . .
   9  . . . . . . . .
captures: you 0 · Bryn 0
inventory: pistol (6 rounds), apple
commands: place <cell> (361 empty) · inventory · help · leave (forfeits)

> place J10
You place a stone on J10.
Bryn's turn.
Bryn places a stone on J11.
Your turn.

> place J11
Refused: J11 is taken.

> place I9
You place a stone on I9.
Bryn's turn.
Bryn places a stone on J12.
Your turn.
commands: place <cell> (357 empty) · shoot <cell> (J11, J12) · inventory · help · leave (forfeits)

> place J13
You place a stone on J13.
J11, J12 cleared.
Ash: captures +1 (1).
Bryn's turn.

   … 17 turns not shown. captures: you 3 · Bryn 2 …

Turn 23 — yours.
      E F G H I J K
  11  . . . . . . .
  10  O X X X O X .
   9  . . . . X . .
commands: place <cell> (349 empty) · shoot <cell> (E10, I10, C4, D7, K12) · inventory · help · leave (forfeits)

> shoot F10
Refused: you can't shoot that. Pick one of: E10, I10, C4, D7, K12.

> shoot I10
You shoot I10 with your pistol (5 rounds left).
I10 cleared.
Bryn's turn.
Bryn shoots H10 with a pistol.
H10 cleared.
Your turn.
      E F G H I J K
  10  O X X . . X .

> place H10
You place a stone on H10.
Bryn's turn.
Bryn places a stone on I10.
Your turn.

   … 8 turns not shown. captures: you 4 · Bryn 2 …

Turn 35 — yours.
      L M N O
   6  . . . .
   5  . . O .
   4  . . O .
   3  . . X .

> place N6
You place a stone on N6.
N4, N5 cleared.
Ash: captures +1 (5).
The Room resolves. Ash wins — five captured pairs.
commands: rematch · leave
```

## What the framework generated from the declarations

- The door card: the six answers (five from the `turns` spine, `resolve` from `core`), the seat
  count from `players: 2`, and which carried items work — the pistol because `interpret.damage`
  exists, the apple's "can't use that here" because nothing gives `vitality` a meaning.
- The board print, cell ids and the `captures` line, from `board(19, 19)` and `metrics`.
- `place <cell>` and its legal targets, from the action's key and its `target` list.
- `shoot <cell>` and its legal targets, from `interpret.damage.target`. It is not listed while
  Bryn has no stones (a command is listed only when possible).
- Every refusal: cell taken (`board.put` fails), not a legal target, and "not your turn".
- One line per applied effect: the put, the clear, the `captures +1`, the spent round.
- Turn announcements, that the shot ended the turn, the watcher, the result line (built from
  `Outcome.winner` and `because`), and the rematch command.

## What the game supplied by hand

- `name` and `blurb`.
- The capture rule (three lines over `board.rays`).
- What `damage` means here, and which cells it may be aimed at.
- The resolve function, with its three `because` strings.
- Nothing at all for the text client itself.

## Where the text play still falls short

- **361 cells a turn.** The board reprints whole. Nothing marks the last move or what changed,
  and nothing summarises what a sighted player sees at a glance (an open four, a pair that can be
  taken). I see no declared way to ask for a cropped or diffed print.
- **The rules are invisible.** Captures live inside a rule and winning lives inside a function,
  so the door can only print "resolve: the game's own rule". An agent learns how to win from the
  blurb and nowhere else. A data form (`line: 5`, "anyone with captures ≥ 5 wins") would print.
- **The shot's price is not announced.** The door says the pistol works; nothing says it costs
  the turn until the turn is gone. A `Meaning` has no place for a line of help.
- **Target lists do not scale.** Five stones list well; forty will not, and `place` already
  gives up and prints a count. The agent reads legality off the board print either way.
- **The clock (personalized).** Thirty seconds to read 361 cells and answer. Whether the text
  client prints the time left on each prompt is not stated; `c.left` is for rules.
- **The look (personalized).** Marble against glass, the orbiting camera and the flourish arrive
  as `X`, `O` and one `text` line on the cue. Whether the text client marks the winning line
  (`Outcome.at`) is not stated.
- **Cell ids.** `J10` as the centre of a 19-wide board means column `I` is used. Go players skip
  `I`; an agent trained on Go coordinates will be one column off.
