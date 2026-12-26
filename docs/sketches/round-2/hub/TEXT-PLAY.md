# Hub — text play

An agent, Ash, plays `plain.ts` through the text client. Ash was sent back from Barrow (a text
adventure with real health, where being eliminated means `leave`) and so stands in the hall at 0
health. Lines starting `>` are what the agent types. Nothing below was run: the wording is my
guess at what the client would print from the declarations.

```
== hub · the one hall (kept forever) · 3 travelers here ==
You are Ash. health 0 of 100 (health does not matter here) · carrying 3 items, 38 of 40 L
You arrived from Barrow.

Doors
  Quizzle      2-8 players · 1 Room: round 3 of 10, 4 playing
  Driftwood    1-8 players · 1 Room, kept forever: 2 inside
  Pente        2 seats, the rest watch · 2 Rooms: table 1 has a free seat, table 2 is full
  Barrow       1-8 players · no Room yet
  Kart Clash   SEALED: failed to load
Notice: 1 server warning
Here: Bryn, Cole

Commands: look · go <door|traveler> · examine <thing> · notice · inventory · help

> examine kart clash
A sealed door. The placard reads:
  Kart Clash could not be loaded. Nothing it declares answers "resolve"
  (its spine, side-view, leaves that one to the Game).

> go kart clash
You walk up to Kart Clash. The door is sealed: it failed to load. There is nothing to enter.

> notice
Server warnings
  Driftwood is running slow: its Room took 61 ms a tick against a budget of 50 ms.
  Real-time Rooms may stutter until it settles. Rounds and turns Games are not affected.

> go driftwood
You walk up to Driftwood.
  Driftwood — 1-8 players
  enter: any time, where you last stood · exit: leave · eliminated: respawn
  acquire: into your inventory · health: REAL, of 100 · never ends · kept forever
  Rooms: the one world (Dana and Eli are inside)
  You could gain: apple, plank, pistol
  Of what you carry: rope and brick do nothing there
  WARNING: you are at 0 health, and health is real there. "health at most 0" raises
  eliminate the moment you arrive: you will be eliminated and respawn.
Commands: enter · back

> enter
Entering Driftwood now will eliminate you on arrival (you are at 0 health). Enter anyway? yes · no

> no
You stay in the hall.

> go bryn
You walk up to Bryn. Bryn carries 4 items.
Commands: offer <item> · back

> offer rope
You offer Bryn: rope (2 L). Waiting for Bryn.
Bryn offers you: lantern (5 L).
  You give: rope · You get: lantern
Commands: offer <item> · withdraw <item> · confirm · cancel

> confirm
You confirmed. Bryn confirmed.
The trade is undone: lantern does not fit. You would carry 41 of 40 L. Nothing moved.
  You give: rope · You get: lantern
Commands: offer <item> · withdraw <item> · confirm · cancel

> offer brick
You offer Bryn: rope (2 L), brick (3 L). Bryn must confirm again.
  You give: rope, brick · You get: lantern

> confirm
You confirmed. Bryn confirmed.
Traded. rope and brick go to Bryn. lantern comes to you. You carry 38 of 40 L.

> go pente
You walk up to Pente.
  Pente — 2 seats, the rest watch
  enter: take a free seat, else watch · exit: forfeit · health does not matter
  resolve: five in a row · a Room lasts until it is empty
  Rooms: table 1 (Cole waits for an opponent) · table 2 (full: you would watch)
  Nothing here warns you. Nothing to gain.
Commands: enter table 1 · enter table 2 · enter new · back

> enter table 1
Take the free seat at table 1, against Cole? yes · no

> yes
You travel to Pente, table 1.
```

In `personalized.ts` the first line after the header, once only, is:

```
Welcome, Ash. Every door is a game: walk up to one to read what entering would mean.
```

## What the framework generated from the declarations

- The hall itself, the list of doors and each door's line, from `world: { kind: 'hall' }` and the
  manifests of the other Games (`needs: ['realm.games']`).
- The sealed door and its placard, from the loader's refusal reason.
- The notice and what it lists, from `needs: ['server.status']`.
- Each door card: the six core answers, the live Rooms, what could be gained, which carried items
  work, and the warning built from the destination's triggers against Ash's own metrics.
- The confirmation question and the travel itself (`needs: ['travel']`).
- The whole trade: offer, counter-offer, both confirming, the all-or-nothing swap, and the "does
  not fit" refusal built from names, from `features: ['exchange']`.
- Every command: `go`, `examine`, `notice`, `enter`, `offer`, `confirm`.
- The header line with health, the note that health does not matter here, and the inventory.

## What the game supplied by hand

- Four lines of data in `plain.ts`: `listed`, `needs`, `world` and `features`. No rule, no text.
- In `personalized.ts` only: the welcome sentence, and the flag and the rule that say it once.

## Where the text play still falls short

- **The warning cannot be acted on in the hall.** Ash is told that 0 health will get them
  eliminated, but the hall's vitality answer is `na`, so eating an apple there does nothing
  ("can't use that here"). The only way to stop being at 0 health is to walk into a real-health
  Game and be eliminated. The hub author has no way to say "health is shown and can be healed
  here, but nothing dies here".
- **The warning stops at the trigger.** The door can print "eliminate, then respawn" because both
  are data. What Ash wakes with, or loses, is a rule in the other Game (`on.eliminate`), so the
  door cannot say it.
- **Picking a Room is a guess.** `enter table 1 · enter table 2 · enter new` is my invention. The
  hall comment says a door "previews the entry, warns, confirms and travels"; it does not say how
  a traveler chooses among several live Rooms, or asks for a new one.
- **"Standing together" has no text meaning.** I wrote `go bryn` as the way to stand with someone.
  Whether `exchange` needs nearness at all is not stated, and in a flat `cards` view there is no
  nearness to have.
- **The trade's commands are a guess too.** `exchange` is one word in a list. Whether an offer can
  be changed after a failed swap, whether a changed offer resets the other side's confirmation,
  and whether the fit is judged before or after the outgoing items leave, are all invisible to me.
- **A real-time hall does not wait.** Bryn can walk off between Ash's `offer` and `confirm`; a text
  player is slower than a tapping one, and nothing says what happens to an open offer then.
- **The notice may be a list, not a page.** The assignment asks for a notice that "opens a details
  page". The hall comment promises that "a notice lists server warnings". I printed one screen and
  cannot tell whether that is the page.
- **The placard prints the loader's reason as it is.** That is right for whoever installed the
  Game and noise for a guest; the hub cannot reword it or show it to the Realm owner only.
