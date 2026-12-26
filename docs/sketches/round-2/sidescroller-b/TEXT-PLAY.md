# Text play — sidescroller-b (personalized variant)

Nothing here ran. This is what I expect the text client to print from the declarations, with an agent
("Ada") playing beside a human on a phone ("Bo"). Lines starting `>` are what the agent types.

```
DOOR  sidescroller-b                                   2–4 players · match (ends when resolved)
  Health matters here: 3 hearts, borrowed (nothing follows you out).
  You could gain: coin ×11 (into your real inventory).
  You could carry out: poisoned (honoured here; ends here when you are eliminated).
  Eliminated → you respawn.   Ends when everyone is at exit → everyone wins.
  Your carried items: apple (consume: heals here), pistol (shoot: hurts/strikes here).
> enter
Lobby: Ada, Bo (2 of 2–4). Starting.

You are at spawn. Health ♥♥♥. Score 0. Inventory: apple, pistol.
Level, left to right:
  here   spawn                     Bo is here
  +2     coin (above)
  +4     spikes, coin (above)
  +7     pit (2 wide), coin ×2 (above)
  +10    block ×3 (brick, overhead), coin ×3 (above the blocks)
  +14    spikes
  +17    pit (2 wide)
  +20    flag (checkpoint) …
Commands: go to <thing> · left · right · jump · use <item> · look · inventory · help
> go to coin
You run right and jump. Bo jumps at the same coin.
Bo takes coin.                                   ← same tick; Bo was judged first. Nothing printed for Ada's touch.
> go to coin
You jump the spikes. You take coin. Inventory: apple, pistol, coin.
> go to block
You cross the pit (coin, coin: Bo takes coin; you take coin). You are under block.
> jump
You bonk block. Block (brick) breaks.
> jump
You jump. (air jump) You jump again. You take coin.
> go to flag
You touch spikes. Health ♥♥♡.
You cross the pit. You touch flag. Checkpoint is now flag.
> go to door
You touch spikes. Health ♥♡♡.
You fall. You are eliminated. You respawn at flag. Health ♥♥♥.
> go to door
You jump spikes ×2. You cross the pit (you take coin ×2).
You touch mushroom. You are poisoned. Mushroom is gone.
Poisoned: health ♥♥♡.
You are at exit. Waiting for: Bo.
Poisoned: health ♥♡♡.
Bo is at exit.
RESOLVED — everyone wins. Everyone reached the exit.
You leave with: coin ×5 (kept), poisoned (carried).
```

## What the framework generated from the declarations

- The door card: seats, health mode and ceiling, the coin count (from the eleven `o` cells with `item: 'coin'`),
  the eliminate and resolve answers, the honoured condition, and which carried items work here.
- The lobby, the start at `zone: 'spawn'`, and the result screen with `because`.
- The level description and the verbs `go to <thing>`, `left`, `right`, `jump`, `use`, `look`, `inventory`.
- One line per applied effect: take, strike/break, hurt (from the spikes' own conferral), eliminate, respawn,
  place, patch (`Checkpoint is now flag`), afflict, remove, resolve.
- The hearts line (from `hud.health: 'hearts'` plus `ceiling: 3`) and the poison drain lines.
- The pickup, break, hurt and jump cues' text lines.
- "Waiting for: Bo" at the exit, from `everyoneAt: 'exit'`.

## What the game supplied by hand

- The map and legend.
- Five one-line rules: coin pickup, checkpoint touch, bonk → strike, fall → eliminate, respawn at checkpoint.
- One more rule in the personalized variant: mushroom → afflict and remove.
- The words `Everyone reached the exit.`
- No text-specific code at all.

## Where the text play still falls short

- **It is a reflex game played by typing.** The Room never pauses; `go to coin` has to hide a whole
  run-and-jump path, including jumping a pit. I assumed the spine's "go to a named thing" does pathfinding
  with jumps. If it only walks, a text player dies in the first pit. The declaration file does not say.
- **Dangers on the way are invisible in the command.** `go to door` walked Ada through spikes twice. A text
  player needs either "go to X avoiding Y" or a refusal such as "spikes are in the way — jump them?".
- **Vertical layout is flattened.** "coin (above)" does not say how high, or whether one jump reaches it. A
  bonk needs "you are under the block", which I invented.
- **Things made from the legend have no names of their own.** Nine coins are all `coin`, three bricks are all
  `block`; `go to coin` must mean "the nearest", and there is no way to say "the coin over the second pit".
- **The same-tick coin is silent for the loser.** That is what the game wants on a screen, but in text the
  agent sees its `go to coin` end with nothing, and has to infer the loss from "Bo takes coin".
- **Air jump has no command of its own.** It is `jump` typed again while airborne, so its timing depends on
  how fast the client turns a line into an input.
- **Poison pace is unseen.** The drain lines arrive, but nothing printed says how often or how much, so an
  agent cannot tell whether it can reach the exit before running out of hearts.
