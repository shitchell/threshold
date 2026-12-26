# Survival — notes

## (a) Line counts

Non-blank, non-comment lines, counted by hand (nothing was run). A code line with a trailing
comment counts as code.

| File | Lines |
|---|---|
| `plain.ts` | 42 |
| `personalized.ts` | 12 |

Where the 42 go: imports 4 · hunger and loot table 2 · manifest and mode 5 · world 8 ·
conditions 1 · the six core things 8 · affordance meanings 13 · closing 1.

`personalized.ts` is 12 lines for four customizations, and one of the four (the gunshot) is a
file on disk and zero lines.

## (b) The five biggest sources of boilerplate or friction

1. **The six-core block is mostly ceremony.** Eight lines, and half of the six answers are
   `standard` or `notApplicable`. The two that carry real game rules (`enter`, `eliminate`) are
   the only ones I would have written unprompted. The block is a fifth of the file.

2. **Interpreting by verb makes me write item mechanics, and write one meaning twice.** `shoot`
   and `bite` both mean "hurt the target", so `damage(target, confers.damage)` appears twice.
   "Spend a round" and "the eaten thing is gone" are facts about pistols and food, not about my
   game, yet they sit in my handlers because the handler is the only place a use becomes
   effects. Thirteen lines, the largest block.

3. **The world is the most invented part and the brief gave me the least for it.** A survival
   game is mostly a map, things in it, and creatures. I made up `scatter`, loot tables, `refill`,
   `respawn` and a library `zombie` in eight lines. Those eight lines hide the most framework. A
   real game would want hand-placed buildings, spawn points and regions, and I do not know how
   that would be written.

4. **Every edge of the shared health value needs a decision in code.** Arriving at 0 needs a
   conditional inside `enter`. Respawning sets health to full, and that is the traveler's one
   real health, everywhere. Both are one line each, but they are the lines I trust least, and
   the door can only explain them by dry-running my function.

5. **Survival needs "while" and the brief offers "when".** Hunger has to climb on a clock, and
   starving has to last as long as hunger is at 100. Triggers fire once, at a crossing. I
   invented `drift` on the metric and `during(...)` in the conditions list. Without them I would
   have needed a tick handler looping over travelers, which is exactly the code a game author
   should not write.

Smaller ones: loot tables cannot say "a handful of rounds" (each roll is one instance; a real
table needs a count per entry). Units are strings and bare numbers (`'10 min'`, `25` meaning
kg) with nothing to check them.

## (c) What I had to invent that the brief did not cover

- **Creatures.** The brief has travelers and world pieces, nothing between. I made a zombie an
  actor with health and a `bite` affordance, whose behaviour raises the same use actions a
  player does. That let `uses` cover it with one line. Whether creatures have metrics at all is
  undefined; `core.eliminate` is about travelers, so I assumed creatures simply despawn.
- **Who the target is.** A first-person shot needs "what is the actor aiming at". I assumed the
  server works it out and hands the handler `target`. Range, cover and spread are all unsaid.
- **What a use spends.** An affordance is "a verb plus what it confers". Ammo is neither. I
  added `needs` to the affordance.
- **Randomness.** Logic is pure, so it cannot roll dice. I put randomness in data (loot tables)
  that the server rolls. A game that needs a random number inside a handler has no way to get
  one.
- **Creating and destroying items.** The brief says nothing is ever copied, and says nothing
  about where items come from or go. Chests create them; eating and shooting destroy them.
- **Per-instance item state.** "Spoiled" here is a tag on the definition (`rotten-meat`). Food
  that goes off over the days of a persistent world would need state on the instance.
- **Level-held conditions and metric drift**, as in (b)5.
- **Position memory.** `spawn(t)` returns you to where you last stood in this Room.
- **What `respawn` resets**, and what `dropInventory` leaves on the traveler. I decided worn
  containers (backpack, wallet) stay and their contents drop, because otherwise a dead traveler
  has nowhere to put the next thing they find, in any game.
- **Where a traveler's first backpack comes from.** I assumed the Realm gives everyone a
  backpack and a wallet.
- **Default container actions**, including take-all as best-effort moves, and the `pile`.
- **How long anything lasts in a world that never ends.** Piles, emptied chests, dropped items:
  I wrote `refill` for chests and nothing for the rest.
- **The door dry-running `core.enter`.** The brief says triggers are data so the door can warn.
  My arrival rule is a function, so the door has to call it.
- **Small list conventions.** Falsy entries are dropped; an effect with no target is *not
  applicable*.
- **`extend`** and its merge rules.
- **Which cue plays for which action.** I assumed a cue named after the verb.

## (d) Where ideas in the brief overlapped or pulled against each other

- **"Silence is a load error" against "a game that customizes nothing should be nearly empty".**
  This is (b)1. Both cannot hold for the six core things.
- **Vitality, triggers and eliminate are three homes for one fact.** "Health 0 kills you" could
  be said in `vitality`, as a trigger, or in the eliminate handler. I let `vitality: standard`
  imply the trigger so I would not write it twice; a reader of my file never sees the trigger.
- **"One real value, no copies" against a game with death in it.** My respawn fully heals the
  traveler for every other game, and my arrival rule hands out 20 health. Dying in Survival is
  the cheapest heal in the Realm. The honest alternatives are worse for me: leave them at 0
  (dead on arrival everywhere) or declare my own health (and then the gun's damage means
  nothing outside).
- **"Compatible by default" against "dying drops your inventory".** The inventory is the
  traveler's for the whole Realm. One bad minute in my game empties it for every game. The door
  warned, but only because it could read `core.eliminate`.
- **Carried conditions against a game-scoped metric.** `starving` comes from my private hunger.
  If it were carried like `poisoned`, another game that acts on `starving` would drain a
  traveler who has no way to eat there. So I needed a second kind of condition that is not
  carried.
- **"An item never says what happens" against items that plainly have mechanics.** A pistol
  needs rounds and food is used up. If the item says so, it is saying what happens. If it does
  not, every game re-writes it.
- **Three owners of "does it fit".** The container's own definition (volume), `core.acquire`,
  and my weight limit. I put the weight limit in `acquire` to avoid a fourth.
- **All-or-nothing against take-all.** Take-all is the opposite of all-or-nothing by nature. It
  works only because the default action marks each move best-effort. I never wrote the words
  "best effort", so the most important fact about it is invisible in my file.
- **"Failed" against "not applicable" for a miss.** A shot at nothing must still spend the
  round. I leaned on *not applicable* for a missing target, which stretches "the target has no
  such thing".
- **Room state against the world.** The brief gives me private typed Room state and a function
  to update it. I have none. Everything is entities, metrics and containers the framework
  already owns. Either that is the right answer for a world game, or I pushed too much onto
  imagined defaults.
- **Folder convention against a readable game file.** The custom gunshot costs zero lines,
  which is the simplest possible. It also means nothing in `personalized.ts` says the sound
  changed, apart from my comment.
- **Ticked first person against the text client.** See the end of `TEXT-PLAY.md`: free aim and
  real time.

## (e) What I would change in the model to make this game simpler

1. **Let a core thing default when its answer follows from something already declared.**
   `room: 'persistent'` already says the world never resolves. `standard` could be the default
   for exit, acquire and vitality. Keep the load error for real contradictions, such as a
   trigger that eliminates in a game with no eliminate handler. That removes four lines.

2. **Split a use into mechanics and meaning.** Let the shared verb own its mechanics (`shoot`
   spends what it needs and picks the aimed target; `consume` uses the item up). Let the game
   give meaning to what is *conferred*, once per quantity:

   ```ts
   means: {
     damage: (n, { target }) => [damage(target, n)],
     vitality: (n, { actor, item }) => [
       change(actor, health, +n), change(actor, hunger, -n),
       item.is('spoiled') && apply(actor, 'poisoned'),
     ],
   }
   ```

   Thirteen lines become seven, the zombie's bite needs nothing, and a shotgun from another
   game works on arrival. A game that wants a gun to mean something else still overrides the
   verb.

3. **Make creatures first-class**: the same metrics, affordances and elimination as travelers,
   with behaviour chosen from a library. Then "zombies drop loot" and "players drop inventory"
   are one idea.

4. **Add level rules beside triggers, and drift on metrics.** "While X, hold condition Y" and
   "this metric moves on a clock" are both data, and both let the door say more.

5. **Give shared metrics declared boundary rules instead of code.** For example
   `arrive: { health: { atLeast: 20, when: 'at 0' } }`. Then the door reads data and needs no
   dry-run, and the Realm owner can see at a glance which games write to shared health.

6. **Declare stakes in the manifest**, or derive them: "this game can take what you carry",
   "this game can change your health". The door should say so for every traveler, not only the
   one arriving at 0.

7. **Keyed objects everywhere a game might be personalized.** I first wrote `scatter` as an
   array and could not patch the zombie entry without restating it. Keyed by name, the
   personalization is one merged line.

8. **Say how a world is authored.** Scatter is enough for a sketch. A real open world needs
   placed pieces, spawn points and regions, probably as a data file found by folder convention.
