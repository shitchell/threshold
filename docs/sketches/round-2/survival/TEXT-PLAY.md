# survival — one visit through the text client

Nothing here ran. This is what I expect the text client to print from `plain.ts`, and what an agent
would type (`>` lines). The agent is the traveler **Ash**, arriving from another Game with **0 health**
and a folded tent (30 L) on their back. Another traveler, **Dara**, is already in the Room.

## Transcript

```
── DOOR: survival ─────────────────────────────────────────────────────────────
A first-person world, 2000 m across. One Room, kept forever. Drop in any time; you arrive where you last stood.
Health matters here and it is REAL (0-100): what happens here follows you out.
Eliminated: you respawn.      Leaving: you walk out with what you carry.
Carried here: all of it, up to 40 L.      Lent if you lack one: wallet.
Honoured here: poisoned (ends when you are eliminated).
Yours in this Game, kept between visits: hunger 0 (0-100, +1 every 3 min while you are here).
While hunger is at least 100 you are starving.
You could gain: pistol, ammo-9mm, canned-beans, spoiled-meat, bandage, cash-bill.
Of what you carry: folded-tent - can't use that here.

!! You are at 0 health. Here, health at most 0 -> eliminate. You will be eliminated as you enter.

> enter
You enter survival. You stand at the spawn.
You are lent a wallet.
Ash is eliminated.
Ash drops everything: folded-tent, wallet.
Ash is healed to 100.
Ash: hunger = 0.
You respawn at the spawn.

> look
Health 100/100 · hunger 0 · carrying 0.0 / 40 L · nobody else in sight
Here: a pile (folded-tent, wallet) at your feet.
Near: chest 14 m north · zombie 60 m east · Dara 120 m north-east
You can: go to <thing> · aim at <thing> · take <item> · loot all (needs a chest in reach) · inventory · leave

> take folded-tent
You take folded-tent (30.0 L). Carrying 30.0 / 40 L.
> take wallet
You take wallet (0.2 L). Carrying 30.2 / 40 L.

  … three chests later, Ash also carries canned-beans x9 and bandage x4 …

> inventory
Carrying 38.5 / 40 L: folded-tent 30.0 · canned-beans x9 4.5 · bandage x4 3.8 · wallet 0.2 (empty)

> go to chest
You walk 14 m north. You are at a chest.
The chest holds: pistol (1.1 L) · ammo-9mm (0.3 L, 12 rounds) · canned-beans (0.5 L) · spoiled-meat (0.9 L) · cash-bill x3
You can: take <item> · loot all · go to <thing> · aim at <thing> · inventory · leave

> loot all
pistol moves from chest to Ash.
ammo-9mm moves from chest to Ash.
canned-beans stays in chest: does not fit.
spoiled-meat stays in chest: does not fit.
cash-bill moves from chest to Ash (wallet).
cash-bill moves from chest to Ash (wallet).
cash-bill moves from chest to Ash (wallet).
Carrying 39.9 / 40 L.

> drop folded-tent
You drop folded-tent. Carrying 9.9 / 40 L.
> take spoiled-meat
You take spoiled-meat (0.9 L). Carrying 10.8 / 40 L.

> use spoiled-meat
You eat spoiled-meat. It is used up.
Ash is healed by 5 (already 100).
Ash: hunger -5 -> 0.
Ash is poisoned.

> look
Health 98/100 · hunger 0 · POISONED · carrying 9.9 / 40 L
Near: chest here · pile (folded-tent) here · Dara 35 m north-east, health 30, aiming at you · zombie 48 m east
You can: go to <thing> · aim at <thing> · use <item> · take <item> · loot all · inventory · leave

> aim at Dara
You aim at Dara (35 m).
> use pistol
You shoot pistol. ammo-9mm: 12 -> 11.
[crack] A shot rings out.
Dara is hurt by 30 -> 0.
Dara is eliminated.
Dara drops everything: pistol, ammo-9mm, canned-beans x2, wallet (cash-bill x41).
Dara is healed to 100.
Dara: hunger = 0.
Dara respawns at the spawn.

> go to pile
You walk 35 m north-east. You are at a pile (pistol, ammo-9mm, canned-beans x2, wallet).
> leave
You leave survival with what you carry. Health 96/100 goes with you; you are still poisoned.
Hunger 1 is kept here for your next visit.
```

## What the framework generated from the declarations

- The whole door card: the six core answers, real health, the 40 L cap, the loaner, the honoured condition,
  the hunger line (from the metric's scope, range and drift), the starving line (from the condition's `while`),
  and "you could gain" (from the chest's loot table).
- The 0-health warning at the door, from the built-in "health reaches 0 -> eliminate" trigger.
- `look`, `go to`, `aim at`, `take`, `drop`, `use`, `inventory`, `leave`, and the distances and names — the
  first-person world kind's text layout and verbs.
- Shooting end to end: the round spent, the cue's text line, damage meaning hurt, health reaching 0 raising
  eliminate, and the respawn.
- The `loot all` command and when it is listed (from the action's key and `target: 'chest'`).
- One line per applied effect, including the "does not fit" line for each move that failed inside `fx.attempt`.
- Poison: honoured by one word, afflicted because the item's conferral is named after it.
- Bills going into the wallet (the wallet item's own definition).

## What the game supplied by hand

- The world's content: chests with a loot table, zombies with health and a bite.
- The `hunger` metric, and the rule that food lowers it (`interpret.vitality`, which had to restate the stock heal).
- The `starving` condition and what one tick of it does (the `ticks` escape).
- The `loot all` action (one line, needing the `contents` escape).
- What death means beyond respawning: drop everything, wake at full health with hunger 0, poison ends.
- Two core answers: `vitality: 'health'` and the 40 L cap.

## Where the text play still falls short

- **`loot all` cannot summarize.** A rule never learns which attempts failed, so it cannot say "took 5 of 7,
  2 left behind". The player gets seven separate lines and has to count.
- **Aiming in a real-time world.** "aim at Dara" then "use pistol" is two commands in a world that does not
  pause; Dara was already aiming. A named shot is resolved like a pointed one, but nothing says how stale an
  aim may be, or whether `shoot Dara` exists as one command.
- **Zombies arrive between prompts.** The text player only learns of an approaching zombie on the next `look`
  or when the first bite prints. I assumed bites print unprompted; the declaration file does not say so.
- **Volume is invisible until it fails.** I printed litres beside every item because otherwise "does not fit"
  is unexplained; whether the stock inventory text shows sizes is unknown.
- **The drop on death is not on the door.** It lives inside a rule function, so the door card cannot warn
  "dying here drops everything you carry" — the single most important thing to know before entering with real
  belongings. Ash lost nothing only because the pile fell at the spawn.
- **Arriving dead.** The door warned, but it could not say what the elimination would cost (same reason), and
  the order of "placed, lent a wallet, eliminated, dropped" is my guess.
- **Poison's clock.** Nothing I declared says how fast poison drains here or when it ends on its own, so the
  text view can only print the word POISONED.
