# Hub — one visit through the text client

Played against `plain.ts`. The agent is **Ash**, who arrives at 0 health with two items. **Bo** is
a human on a laptop whose backpack is full. Lines starting with `>` are what the agent types;
everything else is what the client prints.

```
== The Hall ==
You are Ash. Health 0/100. Backpack: apple, rusty pistol.

Notice: Server is busy — Dead Harbor is running at 21 of 30 steps a second. (open notice)

Doors
  dead-harbor    Dead Harbor · 1–16 players · 1 live Room (5 inside)
  parlor-chess   Parlor Chess · 2 players · no live Rooms
  quiz-night     Quiz Night · 2–8 players · needs a phone each · 1 live Room (lobby, 3 inside)
  kart-chaos     Kart Chaos · SEALED · Failed to load: core answer missing: vitality
People
  Bo (by the entrance)

Commands: look · inventory · go <door|person> · use <door> · trade <person> · open notice

> open notice
-- Server status --
Load: high. Dead Harbor "Harbor night": 21/30 steps a second, 5 travelers.
Other Rooms: normal. Memory 61%. Up 9 days.
(close)

> close

> use apple
You can't use that here.

> trade Bo
You walk over to Bo.
-- Trade with Bo --
  You give: nothing
  You get:  nothing
Commands: offer <item> · withdraw <item> · confirm · cancel

> offer rusty pistol
-- Trade with Bo --
  You give: rusty pistol
  You get:  nothing

-- Trade with Bo --
  You give: rusty pistol
  You get:  bandage

> confirm
-- Trade with Bo --
  You give: rusty pistol (confirmed)
  You get:  bandage

Nothing changed hands: rusty pistol does not fit in Bo's backpack.
-- Trade with Bo --
  You give: rusty pistol (confirmed)
  You get:  bandage

-- Trade with Bo --
  You give: rusty pistol
  You get:  bandage, canned beans

> confirm
-- Trade with Bo --
  You give: rusty pistol (confirmed)
  You get:  bandage, canned beans

rusty pistol left your backpack.
You received bandage, canned beans.
Backpack: apple, bandage, canned beans.

Commands: look · inventory · go <door|person> · use <door> · trade <person> · open notice

> use kart-chaos
You can't use that. Kart Chaos · SEALED · Failed to load: core answer missing: vitality

> use dead-harbor
You walk to the Dead Harbor door.
Dead Harbor: you would join "Harbor night" (5 inside).
Warning: you are at 0 health. Dead Harbor eliminates travelers at 0 health, so you would be eliminated on arrival.
Enter? (yes / no)

> no

> use parlor-chess
You walk to the Parlor Chess door.
Parlor Chess: you would create a new Room and wait for an opponent.
Enter? (yes / no)

> yes
You step through the door.

== Parlor Chess ==
...
```

What happened in the trade, in terms of the declarations:

- Ash confirmed first; that action only set Ash's `confirmed`.
- Bo confirmed second. That action returned three effects: move the pistol to Bo, move the
  bandage to Ash, close the trade. The pistol did not fit even with the bandage gone, so the
  `move` failed and the whole action was undone, including Bo's confirmation. Ash stayed
  confirmed.
- Bo then offered canned beans as well. Changing an offer un-confirms both sides, which is why
  Ash had to confirm again. With the beans leaving, the pistol fit and all three effects applied.

With `personalized.ts`, the only differences in this transcript would be one line after the header
on Ash's first ever visit ("Welcome, traveler. Every door is a game. …"), and no line at all on
later visits. The theme and the phone grid do not show in text.

## What the framework could have generated from the declarations

- The header and the status line (name, health, backpack), from the shared HUD.
- The **Doors** list, from the `door` pieces in `scene`: id, placard lines, and "SEALED" for
  `sealed: true`.
- The **People** list, from who is in the Room and where.
- The **Notice** line and its `open notice` command, from `notice({ lines, opens })`, and the
  whole status page behind it (a built-in page).
- The command list: `use <door>` from pieces that have `use`; `trade <person>` from
  `args: { with: nearbyTraveler }`; `offer <item>` and `withdraw <item>` from
  `args: { item: ownItem }`; `confirm` and `cancel` from having no arguments. Which commands are
  listed at any moment comes from each action's `when`.
- `go`, and "You walk over to Bo" / "You walk to the Dead Harbor door" (walk-then-act).
- The entry question, including the join/create sentence and the 0-health warning. Both strings
  come from `realm.preview`, which reads the destination Game's admission rules and triggers. The
  hub wrote neither.
- The `yes` / `no` commands, from `ask`.
- "Nothing changed hands: rusty pistol does not fit in Bo's backpack", from the failed `move`.
- "You can't use that here" for the apple, and "You can't use that" for the sealed door.
- The lines about items leaving and arriving, from the applied `move` effects.
- Re-printing the trade panel each time it changes, with item names looked up from the item ids
  in the panel's rows.

## What the hub had to supply by hand

- The dead door's placard wording: `Failed to load: <reason>` (the reason itself is the
  framework's).
- The trade panel's title and its two row labels ("You give", "You get") and the "confirmed"
  note.
- Two messages: "One of you is already trading." and "Stand together to trade."
- In `personalized.ts`, the welcome sentence.

What is missing and would need hand-written text to fix: the client never says *who* did what.
When Bo adds an item or confirms, Ash only sees the panel re-printed. A line such as "Bo offers
bandage" would have to be a `tell` in each handler, which `plain.ts` does not do. An agent can
work it out by comparing panels, which is poor.
