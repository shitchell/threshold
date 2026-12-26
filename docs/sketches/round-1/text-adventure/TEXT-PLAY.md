# Text play — Troll Bridge

Lines starting with `>` are what the agent types. Everything else is printed by the text client.
The client format is invented.

## Round 1 — plain.ts, traveler "Ash" (health 45; carrying an apple and a pistol)

```
[hub] Door 4: Troll Bridge. No one inside.
[hub] Note: in Troll Bridge you are eliminated when health reaches 0. You have 45.
> enter troll-bridge

TROLL BRIDGE
Clearing
A mossy clearing ringed by birch. A path runs north to a stone bridge; an overgrown track leads east.
You see: lantern.
Exits: north, east.
Health 45/100 · Carrying: apple, pistol
Commands: look | go <north|east> | examine <lantern|apple|pistol> | take <lantern> | use <apple> | drop <apple|pistol> | inventory | leave

> take lantern
You take the lantern.
Health 45/100 · Carrying: apple, lantern, pistol

> go north
Bridge
A narrow stone bridge over a gorge. The wind smells of wet rock.
You see: troll.
Exits: south.
Commands: look | go <south> | examine <troll|...> | attack troll | use <apple> | use <pistol> on troll | drop <...> | inventory | leave

> examine troll
Big as a haystack, and in no hurry. An iron key hangs on a cord round its neck.

> attack troll
You attack the troll.
The troll staggers, then swings its club at you.
Health 30/100 (-15)

> use apple
You consume the apple. (+20 health)
Health 50/100 · Carrying: lantern, pistol

> use pistol on troll
You shoot the pistol at the troll.
The troll staggers, then swings its club at you.
Health 35/100 (-15)

> use pistol on troll
You shoot the pistol at the troll.
The troll topples into the gorge. Its key rings on the stones.
You see: key.

> take key
You take the key. (It belongs to this place and will stay behind when you leave.)
Health 35/100 · Carrying: lantern, pistol · Here only: key

> go south
Clearing
A mossy clearing ringed by birch. A path runs north to a stone bridge; an overgrown track leads east.
Exits: north, east.

> go east
Gate
The track ends at a cliff. Set into the rock is a door.
You see: door.
Exits: west.
Commands: look | go <west> | examine <door|...> | unlock door | drop <...> | inventory | leave

> unlock door
You unlock the door.
The lock turns. Daylight.
Troll Bridge is over: won (Ash).
[hub] You are back in the hub. Health 35/100 · Carrying: lantern, pistol
```

The lantern left with Ash. The key did not.

## Health reaching zero — plain.ts, traveler "Bo" (health 15, empty-handed)

```
[hub] Door 4: Troll Bridge. No one inside.
[hub] WARNING: in Troll Bridge you are eliminated when health reaches 0. You have 15.
> enter troll-bridge
(clearing printed as above)
> go north
(bridge printed as above)
> attack troll
You attack the troll.
The troll staggers, then swings its club at you.
Health 0/100 (-15)
You have been eliminated.
Troll Bridge is over: abandoned (no one is left inside).
[hub] You are back in the hub. Health 0/100 · Carrying: nothing
```

## What changes in personalized.ts — Ash again (health 45, apple and pistol)

```
> enter troll-bridge
(clearing printed as above)
Wounds 3 of 5 · Carrying: apple, pistol

> go up
Brambles and sheer rock. No way through.

> go east
Gate
The track ends at a cliff. Set into the rock is a door.
You see: door.
Exits: west.
A dart hisses out of the lintel and bites you in the neck.
You are poisoned.
Wounds 3 of 5 · Poisoned · Carrying: apple, pistol

> go west
The poison works in you.
Wounds 3 of 5 · Poisoned · Carrying: apple, pistol

> go north
The poison works in you.
Bridge
(as above)
Wounds 4 of 5 · Poisoned · Carrying: apple, pistol
Commands: look | go <south> | examine <troll|...> | attack troll | use <apple> | drop <...> | inventory | leave

> use pistol on troll
You level it and squeeze. A click, a sigh of damp powder. Thunder-craft does not carry on Troll Bridge.

> use apple
You consume the apple. (1 wound healed)
Wounds 3 of 5 · Poisoned · Carrying: pistol

> leave
Troll Bridge will remember where you stood.
[hub] You are back in the hub. Health 57/100 · Poisoned (dormant here) · Carrying: pistol

> enter troll-bridge
TROLL BRIDGE (continuing)
Bridge
A narrow stone bridge over a gorge. The wind smells of wet rock.
You see: troll.
Exits: south.
Wounds 3 of 5 · Poisoned · Carrying: pistol
```

Stored health behind that excerpt: 45 on entry, 41 and 37 after two poisoned moves, 57 after
the apple. Two things in it are guesses that the declarations do not settle: how a stored value
rounds to whole wounds (shown here as wounds taken, rounded up), and how often the poison ticks
in a Game with no clock (shown here as 4 health per `go` by the poisoned traveler).

## What the framework could have generated from my declarations

- The Game title, each place's printout (my `look` text, then "You see:" from `things`, then
  "Exits:" from `exits`).
- The status line: health from the stock health module (and "Wounds n of 5" from the `hud`
  restyle), conditions, the inventory by name, and the "Here only:" list for Room-only things.
- The whole command list, and its narrowing by context:
  - `look`, `go`, `examine`, `take`, `drop`, `inventory`, `leave` from the `text(...)` world;
  - `attack troll` and `unlock door` from `actions`, offered only when `target` is present
    (and `holding` is satisfied, or else refused with "You need the key");
  - `use <apple>` and `use <pistol> on troll` from crossing the carried items' affordances with
    my `uses` table and its `target`; the pistol command disappears in the personalized Game
    because `refuse` names its verb.
- The echo lines: "You take the lantern", "You attack the troll", "You unlock the door",
  "You shoot the pistol at the troll" (from the item's own verb), "You consume the apple
  (+20 health)" (from `heal`).
- Every stock refusal ("You can't go that way", "You don't see that here", "You can't use that
  here").
- The door warning in the hub, from `triggers`.
- "You have been eliminated", the outcome line, the return to the hub.
- "You are poisoned" and the per-tick poison line, from the shared condition.
- The save and resume lines, from `room.keep`.
- `{you}` printing as "you" for the actor and as a name for anyone else in the place.

## What my Game had to supply by hand

- Three place descriptions and three thing descriptions (the lantern uses its shared one).
- Three narration strings: the troll hit and hitting back, the troll falling, the door opening.
- Three numbers: troll toughness 60, bare-handed blow 10, club blow 15 (1 wound when
  personalized).
- The `strike` function: the only logic in the Game.
- Personalized only: the dart's line, one themed refusal for `shoot`, and three themed
  replacements for stock refusals.

## What the agent could not see

The troll's remaining toughness is private Room state, so neither a human nor an agent sees it;
`examine troll` prints the same sentence at 60 and at 10. To show it I would have to make `look`
a function of state, which I left out to keep the file short.
