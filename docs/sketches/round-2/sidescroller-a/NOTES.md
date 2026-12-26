# NOTES — sidescroller-a

## (a) Check script lines

First run (as soon as the three code files existed):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/sidescroller-a","tsc_errors":0,"plain_lines":35,"personalized_lines":14,"escapes":2}

Run I finished on:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/sidescroller-a","tsc_errors":0,"plain_lines":35,"personalized_lines":14,"escapes":2}

Zero errors on the first run. That says less than it sounds like: almost everything that could be wrong in
this game is a string the checker cannot see (see (d)). Between the two runs I only deleted two comment lines
(a column ruler above the map that did not line up); the counts did not move.

## The spine

**`world: { kind: 'side-view' }`, alone.** It was obvious: the declaration's one-line comment for the kind —
"Run and jump, seen from the side. Raises touch, bonk (a head hits a thing from below) and fall (left the map)"
— is my assignment almost word for word, and `avatar.airJumps` is the personalized double jump.

I did not seriously consider another. I spent a moment on `side-view` + `rounds` (one level = one round, which
would have handed me `resolve` and a clock), and dropped it: the game has no rounds, no clock, and I do not want
"latecomers watch until the next round" or "out-until-next-round" in a co-op run. `turns` never came up.

## (b) Five biggest sources of boilerplate or friction

1. **Nothing says whether walking into an item picks it up.** The spine table answers acquire with
   `inventory` (where it goes), and `ThingDef.item` says "Taking it moves it…", but `side-view` raises only
   touch, bonk and fall — there is no take. I could not tell whether `o: { item: 'coin' }` alone is a
   collectable coin or a decoration, so I wrote a rule. If the spine does take on touch, my rule takes twice.
2. **The same-tick coin has no declared answer.** `fx.give` does not say what it does to an item another
   traveler already holds; `fx.move` fails safely but needs a `from` Thing and the ground is not one;
   `room.judge: 'arrival'` describes inputs arriving from surfaces, while two touches in one tick are raised by
   the server's own physics and do not "arrive" in any order. I needed an escape to say the thing plainly.
3. **Checkpoints.** `zone` offers 'spawn', 'checkpoint' and 'exit' side by side, but only spawn has behaviour.
   "The last checkpoint this traveler touched" is a per-traveler value that is a place, and a metric can only be
   a number or a flag. Second escape.
4. **Three one-line rules that feel like the spine's own defaults.** touch-a-coin takes it, bonk strikes the
   thing, fall eliminates. Every platformer says all three. With those stock, `plain.ts` would have no code at
   all: a map, a legend, and two core answers.
5. **Amounts and ids I cannot see.** What library spikes cost on a 100 scale and then on 3 hearts; how much
   `poisoned` drains per step of its `pace`, in hearts; whether `brick` is a material and whether it breaks under
   `fx.strike`; whether `door` and `flag` pieces carry behaviour of their own; whether the item is called `coin`.
   I had to trust all of them, and the type check passes whatever I type.

## (c) Escapes

1. **`Fx.take(who, thing)`** — pick up a thing lying in the world; fails if it no longer lies there. Needed for
   the coin, and specifically for two travelers touching one coin in one tick: one real coin, one owner, the
   other's action undone. Nothing in `Fx` states that outcome (`give` is silent on a held item, `move` needs a
   `from` that cannot be named).
2. **`Core.respawnAt?: 'spawn' | 'checkpoint'`** — wake at the last thing zoned 'checkpoint' that this traveler
   touched. The word I wanted was `eliminate: 'respawn-at-checkpoint'`, or an option on the side-view avatar;
   neither can be widened from outside. What I rejected instead of escaping:
   - Room state `{ checkpoint }` + `on.touch` + `on.eliminate` with `fx.place`: fits the API exactly, but makes
     the checkpoint shared, so a straggler who falls is teleported ahead to a flag they never saw. That is a
     different game, chosen because the API makes it easy.
   - One `flag()` metric per checkpoint: per-traveler, but each flag becomes a HUD meter and a text line that
     I would then have to hide, plus a rule per flag, and `fx.place(who, 'checkpoint')` is ambiguous with two
     things in that zone.
   The general gap underneath: **no per-traveler value can hold a thing or a place.**

`personalized.ts` needed no escapes of its own.

## (d) Unclear, surprising, two ways to say one thing, type errors

**Type errors hit: none.** Not a compliment to me — the surface is typed where this game is not risky and
stringly where it is. A typo in `everyoneAt: 'exit'`, `zone: 'exit'`, `respawnAt`, `bonk: { block }`,
`conditions: { poisoned }`, `hud: { health: 'hearts' }` or `cues: { jump }` compiles and yields a level nobody
can finish, or a customization that silently does nothing.

Unclear:
- Does touching an `item` thing take it (above)? Does `fall` eliminate by itself? Does `bonk` strike by itself?
  The world kind lists what it *raises* but not what it *does* when nothing answers.
- Does an `on.touch` rule for a thing **add to** or **replace** that thing's `confers`? "A rule adds to stock
  behaviour" is stated only for the five core moments. This decided how I wrote the mushroom.
- `fx.give` on an item someone else holds: steal, fail, or not applicable?
- What the loser of the coin sees. A failed effect "undoes the action" — with a refusal message, or quietly?
  In a co-op real-time game I want quiet, and `fx.attempt` is documented as stopping the undo, not the message.
- Tie-break inside one tick for actions the world raises. I assumed seat order, which means seat 1 wins every
  tied coin for the whole level.
- Spikes: touch once per contact, or every tick while standing on them? Nothing mentions a hurt cooldown, and
  with 3 hearts the difference is the whole game.
- `conditions.poisoned.pace: '10s'`: I read it as "one drain step per 10 s", but the amount per step belongs to
  the shared condition and is translated into hearts by a rule I cannot see. On a 3-heart scale a small drain
  either rounds to nothing or kills in three steps. I could not state "1 heart per step".
- Does `vitality: { ceiling: 3 }` already draw hearts? I wrote `hud: { health: 'hearts' }` as well, not knowing.
- Kind of a legend thing with neither `piece` nor `item` (`S: { zone: 'spawn' }`): by the ThingDef comment its
  key is its kind, so the spawn marker is a thing of kind `'S'`. And the *id* of any legend-placed thing is
  unknowable, so text players and rules can only speak of "a coin".
- Is a zone the one cell that carries it, or a region? `everyoneAt: 'exit'` with four avatars and a one-cell
  door depends on the answer.
- Ragged map rows: allowed? I padded every row to 50 columns to be safe.

Surprising:
- `vitality` is `WRITE IT` for side-view although the level contains library spikes that confer damage. The
  loader could not refuse a game more obviously about health.
- `resolve`'s outcome defaults to ranks by score. In a game that never touches score, with a `when` of
  `everyoneAt`, that default is always wrong; I had to write `winners: 'everyone'`.
- Coins are real currency minted from the map "once per Room". A group can replay the level and mint nine
  coins each time. Nothing lets a Game say "once per traveler" or "from the Realm's purse". I did not escape
  this because the assignment did not ask me to solve it, but the door's "could gain: coin x9" is an offer
  that renews forever.
- A patch cannot add to the map: arrays replace. So the mushroom in `personalized.ts` is placed with
  `at: [37, 5]`, coordinates counted by hand in a map that lives in another file.

Two ways to say one thing:
- **The mushroom, three ways.** (1) data: `confers: { poisoned: 1 }` on the thing, afflicted unasked because
  the Game honours the condition; (2) a real shared item plus `fx.use(c.who, c.target)` — the declaration's own
  example, "touching the mushroom eats it"; (3) a rule with `fx.afflict` + `fx.remove`. I wanted (1), because
  it is data, but nothing in a ThingDef says "used up when touched", and I did not know whether adding a
  `fx.remove` rule would keep or replace the conferral. (2) depends on an item id I cannot check and puts a
  hazard into the item economy. I took (3): one line, every word of it declared.
- **Breaking a brick, three ways.** `fx.strike` and let the material decide; `fx.eliminate(c.target)`; or
  `health: 1` on the block and `fx.hurt`. I took `strike` as the framework's intent, at the price of trusting
  that `brick` breaks.
- **Losing health on spikes, two ways.** The library piece's own conferral, or `confers: { damage: 1 }` in my
  legend. I accepted the default in both files and do not know that a spike costs exactly one heart.
- `on.bonk` as one rule versus a table keyed by kind. The bare rule (`bonk: c => [fx.strike(c.target)]`) is
  shorter and lets the material decide everything, but a head can also bonk another traveler, and I do not know
  what striking a traveler does.

## (e) What I would change

- **Give `side-view` stock behaviour for its own three actions**, overridable in `on`: an `item` thing is taken
  on touch; a bonk is a strike; a fall eliminates. Say so in the kind's comment next to "Raises".
- **Make contention a stated property of the stock take**: one winner, the loser's touch is dropped without a
  message. Then "two players, one coin, one tick" needs no words from any game.
- **Let the spine own checkpoints** the way it owns spawn: touching a thing zoned `checkpoint` sets that
  traveler's respawn point. If zones stay pure names, add a metric kind that holds a thing or place.
- **Type the names the game itself declares.** Zones and kinds are in the legend; `everyoneAt`, `on` table keys
  and `fx.place` could be checked against them. This is the one change that would have made the type check
  mean something for this game.
- **Default a `when`-resolved game with no score to `winners: 'everyone'`**, or accept `teams: 1` as "co-op".
- **A "used up on touch" option on ThingDef** (`uses: 1`), so a consumable hazard or pickup with `confers` is
  pure data.
- **State amounts where a Game sets a pace**: `conditions: { poisoned: { pace: '10s', by: 1 } }`.
- **Let a patch add map things by name rather than by cell**, e.g. `at: 'after:checkpoint'`, or let a legend
  character be reserved in the base map for variants to fill.

## (f) Counts

- Rule functions in `plain.ts`: **3** (`touch.coin`, `bonk.block`, `fall`). Lines inside them: **3** (one each).
- Lines in `plain.ts` that answer one of the six core things: **3** — `vitality: 'health'` (vitality),
  `respawnAt: 'checkpoint'` (eliminate), `resolve: {…}` (resolve) — or 5 counting the `core: {` and `}` around
  them. `players: [2, 4]` feeds the stock `enter` answer but does not replace it; `fall → fx.eliminate` raises
  a core moment rather than answering one.
- Lines in `personalized.ts` that restate something `plain.ts` already said: **0** values. Four path keys are
  named again only to reach inside (`world`, `core`, `on`, `touch`).
