# Text play — text-adventure

Nothing here was run. This is what I expect the text client to print from `plain.ts`, with an agent
(traveler "Mira", carrying an apple and a pistol) typing the `>` lines. A second traveler, Bo, is in
the same Room.

## Transcript (plain)

```
DOOR  text-adventure
  1-8 players, drop in any time. You start in: cellar.
  Health matters here (borrowed: you start at 100, nothing is written back). At 0 health you are sent back to the hub.
  You could gain: lantern.
  Of what you carry: apple (consume: +20 health) works. pistol (shoot: 30 damage) works.
> enter

CELLAR
A damp cellar. Stairs climb north.
Here: lantern, sword. Bo is here.
Exits: north.
Health 100/100. Carrying: apple, pistol.
Commands: look, go north, examine <thing>, take lantern, take sword, drop <item>, consume apple, inventory

> take lantern
You take the lantern. It is yours: it leaves with you.
> take sword
You take the sword. (It stays in this Room.)
> go north

HALL
A long hall. An iron door fills the north wall. A foul smell drifts from the east.
Here: door.
Exits: south, east.
Commands: look, go south, go east, examine door, drop <item>, consume apple, inventory

> unlock door
You need the key.
> go east

LAIR
A cave littered with bones. The hall lies west.
Here: troll (health 60/60).
Exits: west.
Commands: look, go west, examine troll, attack troll, shoot troll, drop <item>, consume apple, inventory

> examine troll
A troll with a club. A key hangs on a cord round its neck.
> attack troll
The troll loses 20 health (40/60).
The troll's turn: the troll hits Mira. Mira loses 20 health (80/100).
> shoot troll
Mira shoots the pistol. The troll loses 30 health (10/60).
The troll's turn: the troll hits Mira. Mira loses 20 health (60/100).
> consume apple
Mira eats the apple. Mira gains 20 health (80/100).
The troll's turn: the troll hits Mira. Mira loses 20 health (60/100).
> attack troll
The troll loses 20 health (0/60). The troll is eliminated.
The key is now in the lair.
> take key
You take the key. (It stays in this Room.)
> go west

HALL
...
Commands: look, go south, go east, examine door, unlock door, drop <item>, inventory

> unlock door
The Room is resolved. Winners: everyone. The iron door swings open.
You leave with: lantern, pistol.
```

Health reaching zero, seen earlier from Bo's side (Bo walked into the lair with no sword and kept
trying things):

```
> drop lantern
Bo drops the lantern.
The troll's turn: the troll hits Bo. Bo loses 20 health (0/100).
Bo is eliminated and returns to the hub.
```

## The same moments in personalized

```
> go north
A dart hisses out of the wall and bites Mira.
Mira is poisoned.

HALL  ...  Wounds 0 of 5. Poisoned.

> unlock door
The iron door does not so much as shiver. It wants its key.
> go east
Poison: Mira takes a wound (wounds 1 of 5).
...
> shoot troll
Barrow-damp has got into your powder. The pistol only clicks.
> go up
Cold stone bars that way.
```

## What the framework generated from the declarations

- The door card: seats, how you enter, health mode, what happens at zero, "you could gain: lantern",
  and which carried items work.
- Each place's view: its text, the things in it, who else is there, the exits.
- `look`, `go`, `examine`, `take`, `drop`, `inventory`, and the list of commands possible right now.
- `attack troll` and `unlock door` as commands, listed only in reach of their target and while
  holding the sword or the key; the stock refusal when they are not.
- `consume apple` healing 20 and `shoot troll` hurting 30: the stock meanings of `vitality` and
  `damage`. Not a line of the game mentions the apple or the pistol.
- The lantern moving into the traveler's real inventory, and the "it leaves with you" line.
- Health reaching zero raising `eliminate`, for the troll and for a traveler; the traveler being sent
  to the hub.
- One printed line per applied effect; the result screen.
- In personalized: the poison's drain and its clock, the "Poisoned" line, the pistol refusal and the
  three re-worded stock messages.

## What the game supplied by hand

- The words: three place texts and four thing texts.
- Three one-line rules: the sword's blow, the door's win, the key appearing when the troll dies.
- `core: { vitality: 'health' }`.
- In personalized: the dart rule, the `drink` cure and its spring, and the refusal wordings.

## Where the text play still falls short

- The troll's turn does not exist in the API. The "troll's turn" lines above come from my
  `takesTurns` escape.
- "Wounds 0 of 5" comes from my `hud.health` escape. I do not know whether a HUD module's options
  reach the text client at all.
- Effect lines are the stock ones ("The troll loses 20 health"). A text adventure wants prose ("Your
  sword bites deep"). I could add an `fx.say` beside each effect, but then both lines print; I found
  no way to replace an effect's line for one rule (a cue's `text` is per effect name, not per rule).
- A place's text is fixed. The hall keeps saying "an iron door fills the north wall" and the lair
  text cannot change once the troll is dead. A place has one `text` and no state.
- Nothing says where the key goes if the traveler carrying it is eliminated or walks out.
- With several travelers the fight is not really shared: each traveler alternates with the troll on
  their own, and nobody waits for anybody.
