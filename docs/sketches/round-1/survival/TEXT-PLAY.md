# Survival — an agent plays through the text client

The world is persistent, so there is no round. This is one visit to the plain game: arrive, loot,
fight, leave. Lines starting `>` are what the agent types. Lines starting `[event]` arrive between
commands, because the world is ticked and does not wait.

```
HUB  Doors: [1] Survival (12 inside)  [2] Trivia Night  [3] Chess
You: health 0/100 · backpack 27.8/30 L (3 items) · wallet (2 cash bills)

> door survival

DOOR  Survival — persistent world, first person, 12 travelers inside.
  Health matters here (0–100). At 0 you are eliminated: what you carry drops where you
  fall, and you start over at a spawn point with full health.
  ! Your health is 0. On arrival it will be set to 20. You keep your things.
  Your hunger here: 62/100, kept from your last visit. It rises 1 a minute.
  Acts here: poisoned, starving (while hunger is 100).
  Usable here: consume, shoot. You carry one thing with no use here: chess clock (press).
  Enter? (yes / no)

> yes

SURVIVAL  You are where you last stood, (34, 10), facing north.
health 20/100 · hunger 62/100 · backpack 27.8/30 L · wallet 2 bills · holding nothing
You see: chest 4 m north · house 30 m north-east · Riley (traveler) 55 m west
Commands: look · go <thing | direction metres> · open <container> · take <item | all> from
  <container> · put <item> in <container> · drop <item> · hold <item> · consume <item> ·
  shoot <target> · inventory · exit

> go chest
You walk 4 m north. The chest is in reach.

> open chest
chest: pistol · 9mm round ×12 · cash bill ×14 · rotten meat · canned beans ×3 · sleeping bag

> take all from chest
Took: pistol · 9mm round ×12 · cash bill ×14 (wallet) · rotten meat · canned beans ×2
Left in chest: canned beans ×1, sleeping bag — no room in backpack (29.85/30 L).

> consume rotten meat
You consume the rotten meat. health 20 → 25 · hunger 62 → 57 · you are poisoned.

[event] poisoned: health 25 → 24
[event] zombie 18 m east, coming toward you.
[event] poisoned: health 24 → 23

> hold pistol
You hold the pistol (9mm round ×12).

> shoot zombie
You shoot. 9mm round ×12 → ×11. zombie health 60 → 30.

[event] zombie bites you: health 23 → 8

> shoot zombie
You shoot. 9mm round ×11 → ×10. zombie health 30 → 0.
zombie is eliminated.

[event] poisoned: health 8 → 7
[event] hunger 57 → 58
[event] Riley (traveler) 9 m west, holding a hunting rifle. Riley health 22/100.

> shoot Riley
You shoot. 9mm round ×10 → ×9. Riley health 22 → 0.
Riley is eliminated. Riley's inventory drops: pile 9 m west. Riley starts over at a spawn point.

[event] poisoned: health 7 → 6

> go pile
You walk 9 m west. The pile is in reach.

> take all from pile
Took: cash bill ×31 (wallet) · apple · 9mm round ×6
Left in pile: hunting rifle — no room in backpack (29.66/30 L).

> consume apple
You consume the apple. health 6 → 26 · hunger 58 → 38.

[event] poisoned: health 26 → 20
[event] poisoned has worn off.

> shoot house
You shoot. 9mm round ×15 → ×14. Nothing happens to the house.

> press chess clock
You can't use that here.

> exit
You leave Survival.
Saved here for your next visit: hunger 38/100 · position (25, 14).
You carry out: health 20/100 · backpack 29.36/30 L · wallet 47 bills.
```

## What the framework could have generated from the declarations

- **The door card.** "Persistent world, first person" from `room` and `view`; the health
  paragraph from `core.vitality` and from reading the effects of `core.eliminate`; "Acts here"
  from `conditions`; "Usable here" from the keys of `uses`.
- **The 0-health warning.** From dry-running `core.enter` on the arriving traveler: it yields
  `set health 20`, so the implied "health 0 → eliminate" trigger no longer fires. Without that
  one line in `enter`, the same machinery would print "you will be eliminated on arrival and
  drop what you carry".
- **The hunger line.** From the metric's `scope: 'game'` (so there is a saved value to show) and
  its `drift`.
- **The status line.** One entry per metric in use, per carried container (with its limit), and
  the held item.
- **"You see".** Every world entity near the traveler, named by its library piece or traveler
  name, with distance and bearing.
- **The command list.** Movement from the first-person control preset; `open / take / take all /
  put / drop / hold` from the default container and inventory actions; `consume` and `shoot`
  from the verbs in `uses` that some carried item affords.
- **Every outcome line.** Each applied effect prints itself: a metric as `old → new`, an item
  move with its destination, a condition gained or lost. Take-all prints its best-effort
  failures with the reason. A follow-on action ("zombie is eliminated", the inventory drop)
  prints after the action that caused it.
- **The event feed.** Applied effects that touch the traveler, or happen in view, between
  commands.
- **"You can't use that here"** (the chess clock's `press` is not a key of `uses`; the door
  listed it for the same reason) and **"Nothing happens to the house"** (an effect that ended
  *not applicable*).
- **Aiming.** `shoot zombie` turns the traveler to face the zombie and then raises the same
  `shoot` action a button press would. The text client needs this; it is not in the game.

## What the game had to supply by hand

- The name, `Survival`.
- Nothing else. No text was written for the text client.

What suffers for it, honestly:

- **Verbs read stiffly.** "You consume the rotten meat" and "You shoot" come straight from the
  affordance names. "Eat" and a sense of the shot landing would need game-supplied wording.
- **The entry rule has no reason attached.** The door can say health will be set to 20; it
  cannot say *why* ("you wake up barely alive"). That sentence would have to be mine.
- **Nothing says the meat is risky before it is eaten.** The `spoiled` tag is on the item, but
  only my `consume` handler knows it means poison here, and that is code the door cannot read.
- **Real time is unkind to a text player.** The zombie bit while the agent was typing. The
  framework would have to decide whether a text client gets slower enemies, a pause, or just
  the event feed.
- **Aim is free in text.** `shoot Riley` never misses on aim, while a player on a phone has to
  point. Either the text client gets a hit chance or it has an advantage.
