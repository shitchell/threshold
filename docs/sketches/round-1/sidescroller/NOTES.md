# Sidescroller — notes

## (a) Line counts

Non-blank, non-comment lines.

| File | Lines | Of which |
|---|---|---|
| `plain.ts` | 41 | 20 level data (map 8, legend 9, `world`/`kind` wrapper 3) · 9 contact rules · 6 core things · 1 state · 2 manifest · 3 import and wrapper |
| `personalized.ts` | 19 | 5 one-line settings · 4 world · 6 rules · 4 imports and wrapper |

Read these numbers with one fact in mind: **the game is short because `kind: "side-view"` is
thick.** Movement, gravity, collision, the camera, the controls and the contact actions all live
inside that one world kind. My 41 lines are a level plus what touching things means. If the
framework does not ship that piece, this game is many times longer and most of it is physics.

## (b) The five biggest sources of boilerplate or friction

1. **A real-time game through a text client.** I wrote zero lines for text and got a client
   that technically works, but the agent in my transcript fell in the first pit and was lapped
   by the human. The generated commands mirror a joystick and a button, each line is a blind
   timing guess, and the Room does not wait. Nothing I can declare in a game fixes this; it
   needs help from the world kind (see (e)).

2. **Health is the traveler's one real value, and a platformer wants to reset it.** Respawning
   has to raise health, or the "health at 0" trigger fires again at once. So `heal(who, "full")`
   on respawn heals the real traveler. In the transcript Kit arrives at 62 and leaves at 66
   after being hurt. Jumping into the first pit is a free full heal for every other game. I
   could not find a short, honest way to close this.

3. **Three of the six core lines are ceremony.** `exit: standard`, `acquire: standard` and
   (nearly) `enter` say nothing a default would not. "Silence is a load error" made me invent
   `standard`, a word that means "the default, said out loud". In a 41-line game that is three
   lines whose only job is to not be silent.

4. **Changing the health ceiling changed the meaning of a number somewhere else.** `damage(who,
   34)` is in ceiling units. Setting the ceiling to 3 silently turns 34 into "eleven times
   dead", so personalized has to find and restate the spikes rule. With more hazards this is a
   hunt through every rule. It is also where "only what differs should need saying" broke: the
   spikes did not change, but their line did.

5. **A patch can reach data but not code or pictures.** Personalized is a patch only because I
   bent plain into a patchable shape: rules as a keyed table (so one rule can be replaced), and
   a side list `things` with hand-counted coordinates (because you cannot merge one mushroom
   into rows of ASCII). Had I written the logic as one function, the natural way, personalized
   would have had to copy it whole.

Smaller ones, still real:

- The keys of `on.touch` and the values of `legend` draw on five kinds of name at once (items,
  pieces, materials, zones, and potentially tags). `coin` is an item, `spikes` a piece,
  `checkpoint` a zone I made up. Nothing stops an item and a piece sharing a name.
- `touch` fires once, when overlap begins. Standing on spikes hurts once. Real platformers want
  a brief no-damage window and a knock-back; that needs a timer per player, which I skipped.
- I made the checkpoint **team-wide** partly because per-player Room state was awkward (a
  spread inside a `set`, plus a fallback for players with no entry yet). The API nudged the
  design. Touching an earlier flag also moves the team checkpoint backwards.

## (c) Things I had to invent that the brief did not cover

- **Where level items come from.** The brief says items move and are never copied. It does not
  say how one comes to exist. My level creates six real coins every time a Room starts, which
  is a money tap for the whole Realm: replay the level, get richer. I assumed "an item written
  into a level is created per Room, and the door can count them". Nothing limits it.
- **Where items go.** Eating the mushroom destroys it. Also not covered.
- **The order of actions inside one tick.** The required case (two players, one coin, one tick)
  needs a rule for who goes first. I assumed earliest contact first, exact ties by a seeded
  per-Room coin-flip, so that join order never decides. The game cannot see or change this.
- **What "not applicable" means for a race.** I assumed the loser's `give` ends "not
  applicable" because the coin has left the place the action found it. See (d) for why that
  word is uncomfortable.
- **An avatar.** The brief has travelers and world pieces but no word for a traveler's body in
  the world. `place(who, spot)` creates and moves it.
- **Zones.** Named cells (`spawn`, `checkpoint`, `exit`) that logic can refer to. They are not
  pieces, items or materials.
- **Actions raised by the world**, and their vocabulary: `touch`, `bonk`, `fall`.
- **A blow as a thing you can send to a material.** `strike(it)` is what a material "reacts"
  to. The brief says glass shatters but not what delivers the hit.
- **`standard`** as a third answer beside "handle it" and "not applicable".
- **`.with(patch)`** and its merge rule, to make "only what differs" writable at all.
- **Respawn.** An elimination that does not remove you from the Room.
- **A co-op outcome.** The brief lists ranks, scores and a winner; I wrote `winners: "everyone"`.
- **When a condition ends in a game** (`endsOn: "eliminated"`). Without it a poisoned player
  respawns, is still poisoned, and dies again forever.
- **A shared sound library picked by name** (`"boing"`). An AI author cannot make a sound file,
  so "custom jump sound" has to mean choosing one. With a folder convention alone the change
  would be a file and no code, invisible in `personalized.ts` and with no caption for the text
  client.
- **Text commands that take time** (`wait 0.6`, several inputs joined on one line).

## (d) Where two ideas in the brief overlapped or pulled against each other

- **"Silence is a load error" against "assume the default and write nothing."** Both are stated
  as rules. For the six core things they cannot both hold. I sided with the first and paid
  three lines.
- **"Every shared thing works in every Game with no work by the Game" against "affordances your
  Game does not interpret do nothing."** A traveler who brings an apple into plain cannot eat
  it, even though plain says health matters. The shared thing does not work by default; it is
  refused by default.
- **"One real value, no copies" against "a Game states its own ceiling."** Translation is not
  free. Three hearts is 33.3 each, so three hits may leave 0.01 health and no elimination,
  unless rounding is pinned down. A traveler arriving at 50 has one and a half hearts. Poison
  drains in stored units, so hearts go fractional. "3 hearts" means "3 hits" only for someone
  who walked in at full health.
- **"Not applicable is harmless" against "all-or-nothing."** For the same-tick coin, the
  loser's `give` is not applicable and the rest of that action still applies. With one effect
  that is right. Had the rule been "take the coin and add a point", the loser would get the
  point without the coin. Harmless for the target is not harmless for the action.
- **Room state "plus the function that updates it" against "logic returns effects."** Those are
  two ways to change things. I folded the first into the second (`set` is an effect) so one
  action stays all-or-nothing.
- **A Room-scoped metric of my own against a per-player field in Room state.** These look like
  the same thing twice. I could not tell which a per-player checkpoint should be, and used
  neither.
- **Triggers are about metrics, but my end conditions are not.** "Everyone at the exit" and
  "fell off the map" are conditions on the world, so they could not be triggers. I had to give
  `resolve` its own `when`, and make falling an action.
- **"Eliminated" as a core event against respawning.** The word says you are out. Here it means
  "go back a bit". Anything else that listens for eliminations (a door warning, a Realm
  statistic) will read my game wrongly.
- **Materials "react" against "the server decides through game logic."** If the physics breaks
  brick on its own, state changes with no game logic. If the game must send `strike`, the
  material is only half of the behaviour. I chose the second.
- **Items have affordances; world pieces do not.** Spikes are as shared as an apple, but only
  the apple carries its number. So the mushroom's effect is data in the item, and the spikes'
  effect is code in my game.
- **Cues "found by folder convention" against "a Game may replace one."** Two ways to do the
  same thing, and only one of them is visible in the game file.
- **A condition's "clock runs only where it acts" against leaving.** A poisoned traveler can
  stand in my level until nearly dead, walk out, and be fine everywhere else. Or die here and
  be cured for real. Both follow from the rules as written.

## (e) What I would change in the model to make this game simpler

1. **Make silence mean "standard" for enter, exit and acquire.** Keep the load error for the
   two that have no universal default: `vitality` and `resolve`. Or let a world kind answer
   enter and exit for the game, since any world with avatars must. Either removes the ceremony
   without losing the check.
2. **Give a Game a way to borrow health.** Something like "health matters here, and a traveler
   leaves with no more than they brought, unless an item gave it". Then respawn can refill
   without becoming a free heal. Today the only clean option is to declare my own metric, which
   throws away the shared health the brief wants me to use.
3. **Let world pieces carry affordances the way items do.** `spikes: touch confers damage`. Then
   most of my rules become "apply what the thing confers", the door and the text key can say
   what spikes cost, and a ceiling change rescales them with no restating.
4. **Let simple rules be data.** Four of my five contact handlers are one fixed effect on
   `who` or `it`. As data they could be merged, listed, described in text, and checked at load ("this
   game can give items, so acquire is addressed").
5. **Add "the rest only if this applied"** to effects, so a race like the same-tick coin cannot
   hand out the side-effects without the item.
6. **Say how items are created and destroyed**, and let a Realm cap what a Game may create.
7. **Give ticked world kinds text verbs above the controls.** The side-view world knows the
   avatar's physics and the map, so it could offer "go to 15,1" or "jump to the ledge" and do
   the timing itself. Without that, rule 6 (an agent can play any Game) is true on paper only
   for anything real-time.
8. **Merge Room-scoped metrics and per-player Room state** into one idea, so there is one
   obvious place for "a value per player in this Room".
9. **Name the kinds in a legend or rule key** only when two collide, and make a collision a
   load error.
