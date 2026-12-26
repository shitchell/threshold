# Sidescroller — text play

An agent named Kit plays the **plain** game with one human, Ana, who is on a phone. Lines
starting with `>` are what the agent types. Everything else is printed by the text client.

Positions are `column,row`, counted from the top-left of the map.

## Transcript

```
DOOR   Sidescroller · 2–4 players · real-time
       matters here: health (at 0 you are eliminated)
       you could gain: up to 6 coin
       you carry: health 62/100 · wallet (3 coin) · pistol
> enter
LOBBY  1 of 2 … Ana joined. 2 of 2. Starting.

GOAL   everyone at exit (0 of 2)
       0         1         2         3
       0123456789012345678901234567890123456789
    0  ........................................
    1  ...............oo.......................
    2  ..............BBBB..............o.......
    3  ......o.................o......###......
    4  @....###...........F..^^...o..........E.
    5  ########..##################...#########
KEY    @ you (Ana is here too) · # floor · B block, brick · ^ spikes · o coin
       F flag, checkpoint · E door, exit
YOU    at 0,4 standing · health 62/100
MOVES  run 5 cells a second · jump 3 up, 4 across at a run
DO     move left|right|stop · jump · wait <seconds> · look · inventory · use <item>
       say <text> · leave
       Join several with ";". Held inputs are released when the line ends.

> move right; wait 0.6; jump; wait 0.6
1.2s   you 6,3 standing on floor · Ana 6,3 standing on floor
       Ana picked up coin at 6,3.  (pickup)
       Your touch on coin at 6,3 did nothing: it was already taken this tick.

> use pistol
       You can't use pistol here.

> move right; wait 0.5
2.4s   you 8,5 falling
2.8s   You fell out of the level. Eliminated.
       You are at spawn 0,4 · health 100/100
       Ana touched flag at 19,4. Room: checkpoint is now flag at 19,4.

> move right; wait 0.6; jump; wait 0.5; jump; wait 0.8; wait 1.0
5.9s   you 15,4 standing on floor · Ana 36,4 running right
       Ana picked up coin at 24,3.  (pickup)
       Ana picked up coin at 27,4.  (pickup)

> jump; wait 0.8
6.7s   you 15,4 standing on floor
       You bonked block, brick at 15,2. It broke.  (break)

> jump; wait 0.8
7.5s   you 15,4 standing on floor
       You picked up coin at 15,1.  (pickup) · wallet (4 coin)

> move right; wait 1.4
8.9s   you 22,4 standing on spikes
       You touched flag at 19,4. Room: checkpoint is now flag at 19,4.
       You touched spikes at 22,4. health 66/100  (hurt)

> move right; wait 0.9; jump; wait 0.8; wait 1.4
12.0s  you 38,4 standing on floor · Ana 38,4 standing on floor
GOAL   everyone at exit (2 of 2)
DONE   Everyone wins.

HUB    you carry: health 66/100 · wallet (4 coin) · pistol
```

Things the transcript shows on purpose:

- **Same coin, same tick** (1.2s). Both avatars reached 6,3 in one tick. The server applied
  Ana's `touch` first, so her `give` moved the coin. Kit's `give` found it gone and ended
  "not applicable". No cue played for Kit and the wallet did not change.
- **The inventory came along** and the pistol got the default "can't use that here".
- **Dying healed me** (2.8s). Kit walked in with 62 real health and left with 66 after taking a
  hit, because respawning restores full health and health is the traveler's one real value.
  That is a hole; see NOTES.
- **Typing a platformer is hard.** Every line is a guess at timing, and the Room does not wait
  while the agent thinks. Ana collected two coins and reached the exit during one of Kit's
  lines.

In the personalized game the same session would differ only in generated text: `health 2/3` in
place of `62/100`, an `m poison-mushroom` entry in the key, `(boing)` after each jump, a second
`jump` accepted in mid-air, and a `poisoned` line in YOU with a health drop each second.

## What the framework could have generated from my declarations

- **The door card**: name and player count from the manifest; "matters here: health" from
  `vitality`; "up to 6 coin" by counting `{ item: "coin" }` cells in `map`; the carried items
  from the traveler.
- **The map**: `map` printed as written, with avatars drawn over it. The author's own legend
  characters are reused, so the text view costs nothing extra.
- **The key**: each legend character with its piece, material, item or zone name.
- **GOAL**: from `resolve.when`, because `everyoneAt("exit")` is a named predicate and not a
  hand-written function.
- **YOU**: position from the world; health and its ceiling from `vitality`; conditions when
  opted in.
- **MOVES**: the avatar's default speed and jump numbers.
- **DO**: `move` and `jump` from the avatar's inputs; `wait` because the game is ticked; the
  rest are the same in every game.
- **Event lines**: one per applied effect, worded by the effect (`give` → "picked up", `damage`
  → the new health, `strike` plus the material's reaction → "It broke", `eliminate` →
  "Eliminated", `place` → "You are at…", `set` → "Room: checkpoint is now…").
- **Cue captions** in brackets, from each cue's name or the named sound's caption.
- **The same-tick line**, from an effect ending "not applicable".
- **"You can't use pistol here"**, the default refusal.
- **DONE**, from `resolve.outcome`.

## What my game had to supply by hand

Nothing. Neither file has a line that exists for the text client.

That is the honest count, but the result has gaps a hand-written layer would normally fill:

- **Hazards are not described until they hurt.** The key says `^ spikes` but not "costs 34
  health", because that number lives inside a function. The agent learns it by touching them.
- **`set` prints raw state.** "Room: checkpoint is now flag at 19,4" reads well only because my
  state happens to hold a thing. A less lucky state shape would print as noise.
- **No verbs above the controls.** The commands mirror a joystick and a button. An agent wants
  "go to the coin at 15,1", and nothing I declared can produce that.
- **No pause.** The text client cannot make a real-time Room wait for a slow thinker.
