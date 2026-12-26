# TEXT-PLAY — sidescroller-a (plain), one run through the text client

Nothing here was run. This is what I expect the text client to print from `plain.ts`, with the agent's
input after `>`. The agent is seat 2; Mara (a person on a phone) is seat 1. Where I had to guess what the
framework prints, the lists at the bottom say so.

```
> look door sidescroller-a
sidescroller-a — 2 to 4 players.
  Enter      lobby (waits for 2), then at spawn
  Exit       leave, with what you carry
  Eliminate  respawn at your last checkpoint
  Acquire    into your real inventory
  Vitality   health, borrowed: you start at 100, nothing follows you out
  Resolve    when everyone is at exit — everyone wins
  You could gain: coin x9.  You could lose: nothing.
  You carry: apple (consume: heals 20 here), pistol (shoot: hurts 30 here).

> enter
Lobby: Mara, you. 2 of 2-4 — starting.
You are at spawn. Health 100/100. Inventory: apple, pistol.
To the right: coin (4), coin (5), a gap (11), flag (14), spikes (17), coin (25), a gap (29), flag (33), spikes (39), door (47).
Above: coin (11, up 2), coin (12, up 2), block x3 (21, up 3), coin x3 (21, up 4), coin (30, up 2).
Mara is here.
Commands: go to <thing>, left, right, jump, stop, use <item>, look, inventory, leave

> go to coin
You run right.
Mara runs right.
Mara took coin.
You could not take coin: it is not here.          <- both touched it in one tick; seat order went to Mara
You took coin.                                    <- the next one along

> go to flag
You run right. A gap is ahead.
> jump
You jump. You took coin. You land.
You reached flag (checkpoint).
Mara fell.
Mara was eliminated. Mara respawns at spawn.      <- she had not touched the flag yet

> go to block
You run right. spikes are in the way.
> jump
You jump. You land on spikes.
spikes hurt you for 34. Health 66/100.
> go to block
You are under block.
> jump
You bonk block. block breaks.
> jump
You jump. You took coin. You took coin.
Mara took coin.

> go to door
You run right. A gap is ahead.
> jump
You jump. You took coin. You land.
You reached flag (checkpoint).
You run right. spikes are in the way.
> jump
You jump. You land.
You are at door (exit). Waiting for: Mara.
Mara is at door (exit).
Resolved: everyone wins — Everyone reached the door.
You keep: coin x5.
```

## What the framework generated from my declarations

- The door card: the six answers (from the `side-view` spine plus `core`), the player range, "could gain: coin x9"
  (counted from the `o` cells of the map), and which carried items mean something here (vitality and damage
  have stock meanings because `vitality: 'health'`).
- The lobby and its 2-player minimum (`players: [2, 4]`).
- The whole view: named things with distances and directions, from `map` + `legend`.
- Every command: `go to`, `left`, `right`, `jump`, `stop` from the world kind; `use <item>`, `inventory`, `leave`
  from the shared core.
- One line per applied effect: "took coin", "block breaks", "hurt you for 34", "was eliminated", "respawns".
- The refusal line for the failed second take.
- Spike damage, health reaching 0, the respawn, borrowed health refilling: all stock.
- "Waiting for: Mara" and the result screen, from `resolve.when` and `outcome`.

## What the game supplied by hand

- The level (`map`, `legend`).
- Three one-line rules: touch a coin = take it; bonk a block = strike it; fall = eliminate.
- Three core answers: health matters; respawn at a checkpoint (an escape); resolve when everyone is at the exit,
  everyone wins, and the `because` sentence.
- Nothing at all for the text client itself.

## Where text play still falls short

- **It is a platformer with a clock nobody waits on.** "A gap is ahead" followed by `> jump` only works if the
  avatar stops at hazards for a text player, or if `go to` path-finds and jumps by itself. The declaration file
  promises "go to a named thing" but not whether `go to` crosses a gap, avoids spikes, or stops short. If it
  auto-jumps everything, text play is one command (`go to door`); if it does not, a text agent with a 1-2 s turn
  time cannot time a jump at all. I wrote the transcript in between, which is the least likely of the three.
- **Bonking from below needs positioning the text view cannot express.** "You are under block" is my invention;
  nothing says the text layout knows "under". Same for the coins inside the brick alcove.
- **Nine things called "coin".** `go to coin` picks one — presumably the nearest. Legend-placed things have no
  ids a player can name, so the agent cannot say "the coin over the second gap".
- **Same-tick contention reads as a failure.** The loser sees "could not take coin", which is accurate but noisy
  in a co-op run; I have no way to say "fail silently" (`fx.attempt` stops the undo, not the message — as far as
  the declaration says).
- **The checkpoint is invisible in text.** "You reached flag (checkpoint)" is a guess: touching a checkpoint
  changes no metric and applies no effect, so by the "one line per applied effect" rule it prints nothing, and a
  text player cannot tell where they will wake.
- **Double jump (personalized)** adds no command: `jump` twice, with timing a text client does not have.
