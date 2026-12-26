# Threshold — game sketch brief (round 1)

## What you are doing

You are writing a game for a framework that **does not exist yet**. Nothing you write will be
run. We are trying to find the *simplest way a game could possibly be written*, so that we can
then build the framework that makes it real.

So: **invent the API you wish you had.** There is no existing API to look up and no wrong import.

- Shorter and more obvious beats clever.
- If something can be plain data, make it data, not code.
- If a sensible default could exist, assume it does and write nothing. A game that customizes
  nothing should be nearly empty.
- Never implement the framework's insides. Write only what a *game author* would write.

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
| Game | One door in the hub. (Formally a "Place" of type `game`.) |
| Room | One live instance of a Game: a match, a table, a persistent world. |
| Traveler | A person (or an AI agent) in a Realm, with an inventory and PlayerState. |
| Surface | One connected screen. A session has exactly one *primary* surface that controls, and may have *companion* surfaces (a phone showing private information or taking private input beside a shared TV). |
| Manifest | What a Game declares about itself so the server can load it and the hub can draw its door. |

## Rules every game lives under

1. **The server decides everything.** Clients only show state and send input. Game logic is
   pure: given state and an action it *returns* what should change (effects, as data). It never
   mutates anything and never does I/O.
2. **Compatible by default, personalized second.** Every shared thing works in every Game with
   no work by the Game. A Game may restyle, override, opt out of or refuse almost anything —
   but only by choosing to.
3. **A minimal shared core.** Every Game must address six things — a traveler *entering*,
   *exiting*, being *eliminated*, the Room *resolving* (ending with an outcome), *acquiring* an
   item, and *vitality* (does health matter here?) — either by handling each or by explicitly
   saying "not applicable". Silence is a load error.
4. **Inventory and PlayerState go everywhere**, even into a text game. A Game may restrict what
   is usable; it may not hide the inventory.
5. **People need only a browser**, and can play as guests.
6. **An agent can play any Game through a text-only client**: see everything a player sees and
   do everything a player does, as text.
7. **TypeScript everywhere**, with types shared by the server, the browser and the text client.

## What the framework can do for you

These are capabilities, described in words. How a game *asks* for them is yours to invent.

**Items.** One definition per item, shared by all Games. An item has tags (`weapon`, `food`),
abstract *affordances* (a verb plus what it confers — an apple: `consume` confers vitality +20;
a pistol: `shoot` confers damage 30), and physical dimensions and mass. An item never says what
happens in your Game; **your Game interprets** the affordances it cares about (vitality +20 is
+20 health in one game and one extra guess in another). Affordances your Game does not
interpret do nothing, and the player gets a "can't use that here" message (a default one, an
item-specific one, or yours). Items can be containers (a backpack, a wallet, a chest). Picking
up or trading *moves* the one instance; nothing is ever copied.

**Materials and world pieces.** A library of named world-building pieces (wall, floor, door,
card, crate…) and materials (glass, wood, concrete, stone…). A material defines how a thing
looks *and how it reacts*: glass shatters, wood burns. An object just says what it is made of
and inherits both. A Game may override or re-mix materials for its own look.

**Cues.** Sounds and visuals that play when something happens (a shot, a break, a pickup).
Shared defaults exist; a Game may replace one. Cues never change state.

**Metrics (PlayerState).** Numbers and flags on a traveler. Built in: `health` (stored 0–100; a
Game states its own ceiling, such as 3 hearts, and values translate automatically) and `height`
(a length; a deliberately silly test metric). A Game may also use a shared metric by name and
type (`Wisdom(int)`), or declare its own (`mygame:stamina`) scoped to the Room, to that Game
across visits, or to the whole Realm. Each metric has a type that fixes what can be done to it.
A Game uses the one real value of a shared metric — there are no copies. A Game that wants
"what happens here stays here" declares its own metric.

**Conditions.** A carried status such as `poisoned` (drains health). It travels with the
traveler but does nothing in a Game unless that Game opts in, and its clock runs only where it
acts.

**Triggers.** "When a metric meets a condition, raise an action" (health reaches 0 →
eliminate), declared as data. Because they are data, the door into a Game can warn a traveler
before they enter ("you are at 0 health, which will…").

**Actions and effects.** A player's input, a timer, or your simulation raises an *action*. Your
logic turns it into a list of effects. The server applies the list all-or-nothing. Each effect
ends as *applied*, *not applicable* (the target has no such thing — harmless), or *failed* (a
full backpack — the whole action is undone, unless you marked that effect best-effort).
Consequences (a death) run afterwards as follow-on actions.

**Room state.** Your Game's private, typed state (the board, the current question, whose turn
it is) plus the function that updates it. A standard turn manager exists. When the Room resolves
it reports an outcome (ranks, scores, a winner).

**Joining and Rooms.** One Room or many; open-join, lobby, spectate-then-join-next-round, or
spectate-only. Policies for disconnects. Rooms can be short matches or long-lived worlds.

**Timing.** Turn-based (nothing happens between moves) or ticked (the server steps your
simulation about 30 times a second and broadcasts snapshots).

**Drawing.** The world is drawn with the framework's own scene pieces — you never touch a 3D
library directly. 2D is the same 3D scene seen through a flat camera. A Game whose world is
pure text is drawn as text in the page. The HUD (health bar, inventory, score, menus) is a
shared set of themeable modules that bind to metrics and room state; a Game picks, restyles or
omits them.

**Controls.** Declare on-screen joysticks and buttons and what action each one means; keyboards
map to the same actions.

**Assets.** Art, audio and effects are found by folder convention; a Game states a preferred
look (for example `8-bit`) and falls back to the default.

**Text client.** Every Game is playable as text. Ideally the framework generates the text view
and the list of commands from what you already declared.

## What to produce

Write only inside your own folder. Five files:

1. **`plain.ts`** — the game with **zero customization**: every default accepted. Make it as
   short as you honestly can.
2. **`personalized.ts`** — the same game with the customizations listed in your assignment.
   Only what differs from plain should need saying.
3. **`WISHLIST.md`** — a table of every framework thing you used: name · kind (function,
   component, type, data key, folder convention…) · one-line contract · used in plain? · used
   in personalized?
4. **`TEXT-PLAY.md`** — a short transcript of an agent playing one round through the text
   client: what the client prints and what the agent types. Then two lists: what the framework
   could have generated from your declarations, and what your game had to supply by hand.
5. **`NOTES.md`** — (a) line counts of both files; (b) the five biggest sources of boilerplate
   or friction; (c) anything you had to invent that this brief did not cover; (d) places where
   two ideas in this brief overlapped or pulled against each other; (e) what you would change in
   the model above to make your game simpler.

## Rules for this exercise

- Do not read anything else in this repository — not the existing code, not the other docs, not
  the other sketch folders. We want your fresh take.
- Do not run, install or build anything. No git commands. No `cairn` commands.
- Mark each imagined framework import clearly (for example, import everything from
  `threshold`).
- Be honest in the notes. A sketch that reports real friction is worth more than one that looks
  tidy.
