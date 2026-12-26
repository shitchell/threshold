# Threshold — game sketch brief (round 2)

## What you are doing

You are writing a game for a framework that **does not exist yet**. Nothing you write will be
run. In round 1, eight games were each written against an API their author made up. Those were
merged into one API, and that API is now a real TypeScript declaration file. Your job is to
write a game against it, so we learn two things: how short and obvious a game is under it, and
**what it is missing**.

So this time the API is **not** yours to invent. It is this file, and you must read all of it
before you write anything:

    docs/sketches/round-2/threshold.d.ts

- Shorter and more obvious beats clever.
- If something can be plain data, make it data, not code.
- If a default exists, accept it and write nothing. A game that customizes nothing should be
  nearly empty.
- Never implement the framework's insides. Write only what a *game author* would write.
- **Never bend your game to fit the API.** If your game needs something the API does not have,
  do not drop the feature, do not fake it with something that is nearly right, and do not build
  it by hand out of unrelated pieces. Declare what you needed in `ESCAPES.d.ts` (below), use it,
  and say so. A missing piece that you report is the most useful thing you can hand back.

## Threshold in a few sentences

Threshold is a self-hosted "shared universe" of games. One **traveler** walks a hub of doors;
each door is a game. The traveler's inventory and stats travel with them, and objects cross
between games: a gun from a survival game can be drawn in a board game, and that game decides
what it means. A family plays party games around a TV with phones as controllers; friends play
across the internet. Most games are meant to be written by an AI from a short request, by
snapping together built-in pieces.

## Words

| Word | Meaning |
|---|---|
| Server | The one authority. Runs all game logic. |
| Realm | A friend group's private universe on a server. Travelers and their belongings live here. |
| Game | One door in the hub. |
| Room | One live instance of a Game: a match, a table, a persistent world. |
| Traveler | A person (or an AI agent) in a Realm, with an inventory and PlayerState. |
| Thing | Anything a rule can point at: a traveler, a creature, a piece of the world, a board cell, an item. |
| Spine | The built-in shape a Game hangs on: a world kind, rounds of steps, or turns. It brings the drawing, the controls, the text view and the answers to the six core things. |
| Surface | One connected screen. Each traveler's own surface shows their view and takes their input. The **stage** is a shared screen (a TV) that belongs to the Room: it shows public state only and controls nothing. With no stage connected, each surface also shows the public view. |
| Manifest | What a Game declares about itself so the server can load it and the hub can draw its door. |

## Rules every game lives under

1. **The server decides everything.** Clients only show state and send input. Game logic is
   pure: given a context it *returns* what should change (effects, as data). It never mutates
   anything and never does I/O. A value per traveler is a metric; a value per Room is Room
   state; every change to either is an effect.
2. **Compatible by default, personalized second.** Every shared thing works in every Game with
   no work by the Game. A carried item works wherever what it confers can apply, unasked. A
   Game may restyle, reinterpret, opt out of or refuse almost anything — but only by choosing to.
3. **A minimal shared core.** Every Game must address six things — a traveler *entering*,
   *exiting*, being *eliminated*, the Room *resolving* (ending with an outcome), *acquiring* an
   item, and *vitality* (does health matter here?). A Game that declares a spine has addressed
   them through it: the spine states an answer for each, the loader prints the six and the door
   shows them. You write an answer only to differ from the spine's, or where the table in the
   declaration file says `WRITE IT`. A rule you write for one of these moments adds to the stock
   behaviour; it does not replace it. A Game is refused at load only when nothing it declares
   answers one of the six, or when two of its pieces contradict each other.
4. **Inventory and PlayerState go everywhere**, even into a text game. A Game may restrict what
   is usable; it may not hide the inventory.
5. **Health has two modes, and the door shows which.** *Real*: the Game uses the traveler's one
   real health, so what happens here follows them out. *Borrowed*: everyone starts at the Game's
   ceiling, items still heal, the HUD and the door treat it as health, and nothing is written
   back. A Room that is kept forever defaults to real; a Room that resolves (a match) defaults to
   borrowed; a Game may state either. What a respawned traveler wakes with is the Game's own rule.
6. **Amounts are in the Game's own units.** A rule speaks its Game's scale: in a three-heart
   game a spike costs 1, not 34. The framework translates at the Game's edge, amounts conferred
   by items arrive already translated, and zero means zero.
7. **Only declared data creates real items**: things placed in a world, loot tables, loaners
   and a prize. A rule can move an item; it cannot make one. The door states what a traveler
   could gain.
8. **People need only a browser**, and can play as guests.
9. **An agent can play any Game through a text-only client**: see everything a player sees and
   do everything a player does, as text. A shared real-time Room never pauses for it.
10. **TypeScript everywhere**, with types shared by the server, the browser and the text client.

## What the framework does for you

How a game *asks* for each of these is in the declaration file. This is the background that
types cannot carry.

**Items.** One definition per item, shared by all Games. An item has tags (`weapon`, `food`),
abstract *affordances* (a verb plus what it confers — an apple: `consume` confers `vitality`
+20; a pistol: `shoot` confers `damage` 30), and physical dimensions and mass. An item never
says what happens in your Game. The verb owns its mechanics (eating uses the apple up; shooting
spends a round and picks what was aimed at). **Your Game gives the conferral its meaning**
(vitality +20 is +20 health in one game and one extra guess in another). Two meanings come
unasked, wherever health matters: `damage` hurts whatever has health and strikes whatever does
not, and `vitality` heals. Whatever that causes is an ordinary effect in the action's effect
list. A conferral that nothing gives a meaning to does nothing, and the player gets a "can't use
that here" message (a default one, an item-specific one, or yours). A Game can turn away a verb,
a tag or one item with its own words. Items can be containers (a backpack, a wallet, a chest).
Picking up or trading *moves* the one instance; nothing is ever copied.

**Materials and world pieces.** A library of named world-building pieces (wall, floor, door,
card, crate, spikes, chest…) and materials (glass, wood, concrete, stone…). A material defines
how a thing looks *and how it reacts* to a blow: glass shatters, wood burns. An object just says
what it is made of and inherits both. A Game may re-mix a material for its own look. A piece can
have health, and can confer something the way an item does (spikes confer damage on touch).

**Cues.** Sounds and visuals that play when something happens (a shot, a break, a pickup), each
with a line for the text client. Shared defaults exist; a Game may replace one. Cues never
change state. A mark that must stay (paint on a wall) is state, not a cue.

**Metrics (PlayerState).** Numbers and flags on a traveler. Built in: `health` (a Game states
its own ceiling, such as 3 hearts) and `height` (a length; a deliberately silly test metric). A
Game uses a built-in; it can never declare one. Every Room also keeps a `score` per traveler. A
Game may declare its own metric, scoped to the Room, to that Game across visits, or to the whole
Realm, or ask for the Realm's shared metric of a given name and kind. A metric's kind fixes what
can be done to it.

**Conditions.** A carried status such as `poisoned` (drains health). It travels with the
traveler but does nothing in a Game unless that Game honours it; its clock runs only where it
acts, at the pace that Game sets. A Game can also hold a local condition that never leaves it.

**Triggers.** "When a metric meets a test, raise an action" (health reaches 0 → eliminate, which
comes with vitality and is never written), declared as data. Because they are data, the door
into a Game can warn a traveler before they enter ("you are at 0 health, which will…").

**Actions and effects.** A player's input, a timer, a step, or the world raises an *action*.
Your rule turns it into a list of effects. The server applies the list all-or-nothing. Each
effect ends as *applied*, *not applicable* (the target has no such thing — harmless), or
*failed* (no room in a backpack — the whole action is undone, unless you marked that effect
best-effort). Consequences (a death, something you raise) run afterwards as follow-on actions.

**Room state.** Your Game's private, typed state (the board, the checkpoint), changed only by
effects. A state piece such as a board is state, drawing, tap targets and text at once. When the
Room resolves it reports an outcome (ranks, a winner, everyone, nobody) and why.

**Spines.** A world kind owns a space with bodies in it: its camera, controls, physics and text
layout, and the actions it raises (a touch, a fall, an arrival). Rounds run named steps against
a clock, everyone at once; ready-made steps ask everyone privately, poll, and reveal. Turns let
one seat act at a time. A Game may combine them.

**Joining and Rooms.** One Room or many; lobby, take-a-seat, drop-in-any-time or watch-only;
latecomers to a rounds game watch and join at the next round. Rooms can be short matches or
long-lived worlds. Teams are balanced for you.

**Drawing.** The world is drawn with the framework's own scene pieces — you never touch a 3D
library. 2D is the same 3D scene seen through a flat camera. A world of pure text is drawn as
text in the page. The HUD is a shared set of themeable modules: one appears for whatever you
declare (health, each metric, score, round, clock, turn, conditions) and the inventory always;
a Game restyles, re-lays or omits them.

**Controls.** Every action gets a control, a tap target, a key and a text command from what is
already declared. There is nothing to declare.

**Assets.** Art, audio and effects are found by folder convention; a Game states the look it
prefers (for example `8-bit`) and each asset falls back to the default.

**Text client.** Every Game is playable as text, with nothing written for it: the view, the list
of commands possible right now, the door card before entry, and one printed line for every
applied effect all come from what you declared. In a real-time world the world kind gives text
players verbs above the controls (go to a named thing, aim by name), and a named shot is
resolved like a pointed one.

**Also done without a word from you:** the lobby, results and rematch screens; grace for
disconnects; stock refusals with a reason built from names ("not your turn", "no guesses left",
"does not fit"); the door's pre-entry text (what matters here, what could be gained or lost,
which carried items work); and whether the Room is ticked.

## What to produce

Write only inside your own folder. Five files:

1. **`plain.ts`** — the game with **zero customization**: every default accepted. Make it as
   short as you honestly can.

   ```ts
   import { game, fx } from 'threshold'
   export default game({ /* the game */ })
   ```

2. **`personalized.ts`** — the same game with the customizations listed in your assignment,
   written as a **patch of plain**: only what differs. Do not copy plain and edit it.

   ```ts
   import { extend } from 'threshold'
   import plain from './plain'
   export default extend(plain, { /* only what differs */ })
   ```

3. **`ESCAPES.d.ts`** — a declaration for **each thing your game needed that the API lacks**,
   each with a comment saying why. This file is how gaps get reported. If nothing was missing it
   stays empty (leave a one-line comment saying so).

   ```ts
   declare module 'threshold' {
     // why: <what the game needed, and why nothing in the API does it>
     interface Fx { shuffle(pile: string): Effect }

     // why: …
     interface Worlds { 'top-down': { kind: 'top-down'; track: readonly string[] } }
   }
   ```

   - Put everything inside one `declare module 'threshold' { … }` block. No `import` or `export`
     lines at the top of the file.
   - One declaration per need, each with its own `// why:` comment. The check script counts
     declarations, so two needs are two declarations.
   - Interfaces merge, so you can add to the API in place: a key to `GameDef<S, M>`, a world kind
     to `Worlds`, a step kind to `Steps<M>`, an effect to `Fx`, a field to `Ctx<S, M>` or
     `Basics<M>`, an answer to `Core<S, M>`. Copy the interface's name and type parameters
     exactly. A new function or type is simply declared.
   - A list of allowed words (a union such as `Stock`, or the words of one `core` answer) cannot
     be widened from outside. Declare a new key or function instead, and say in the comment which
     word you wanted.
   - An escape is a *declaration*: never an implementation, and never a way to quiet the checker.

4. **`TEXT-PLAY.md`** — a short transcript of an agent playing one round through the text
   client: what the client prints and what the agent types. Then three lists: what the framework
   generated from your declarations; what your game had to supply by hand; and where the text
   play still falls short.

5. **`NOTES.md`** —
   (a) the check script's JSON line from your **first** run, and from the run you finished on;
   (b) the five biggest sources of boilerplate or friction;
   (c) every escape and why you needed it — or "none";
   (d) where the API was unclear or surprising, where it offered two ways to say one thing, and
       which type errors you hit on the way;
   (e) what you would change in the API to make your game simpler;
   (f) counts: rule functions in `plain.ts` and the lines inside them; lines in `plain.ts` that
       answer one of the six core things; lines in `personalized.ts` that restate something
       `plain.ts` already said.

## Check your work

Before you finish, run the check script on your folder. It works from any directory:

    bash docs/sketches/round-2/check.sh <your folder>

It type-checks every `.ts` and `.d.ts` file in the folder against the declaration file and prints
one JSON line, with the compiler's errors on stderr:

    {"folder":"…","tsc_errors":0,"plain_lines":40,"personalized_lines":15,"escapes":2}

- Run it as soon as you think the game is written, and **keep that first line** for `NOTES.md`.
- Then get to **`"tsc_errors":0`**, and report that line too, in `NOTES.md` and in your reply.
- Reach zero honestly. No `any`, no `// @ts-ignore` or `@ts-expect-error`, no `!`, and no `as`
  casts — except to give `c.entry` (typed `unknown`) the type of your own round entries. If the
  types stop you from writing something your game really needs, that is a gap: declare it in
  `ESCAPES.d.ts`. If they stop you because you misread the API, fix the game and note it in (d).
- The checker cannot see everything. It does not know whether you wrote the answers the spine
  table marks `WRITE IT`, or whether an id you name exists. Those are yours to get right.

## Rules for this exercise

- Read this brief, your assignment and `docs/sketches/round-2/threshold.d.ts`. Read **nothing
  else** in this repository — not the existing code, not the other docs, not the other sketch
  folders (round 1, or anyone else's in round 2), not `_proof/`. We want your fresh take.
- Do not run, install or build anything except the check script above. No git commands. No
  `cairn` commands.
- Import only from `'threshold'` (and from `./plain` in `personalized.ts`).
- Be honest in the notes. A sketch that reports real friction, or a real gap, is worth more than
  one that looks tidy.
