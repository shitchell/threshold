# Notes — sidescroller-b

## (a) Check script lines

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/sidescroller-b","tsc_errors":0,"plain_lines":38,"personalized_lines":14,"escapes":1}

Finishing run: identical.

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/sidescroller-b","tsc_errors":0,"plain_lines":38,"personalized_lines":14,"escapes":1}

It passed first time. Between the two I ran one deliberate probe (misspelled the state key inside `fx.patch`,
got `TS2561 … 'checkpint' does not exist … Did you mean 'checkpoint'?`, and reverted), to learn whether
`fx.patch` is really tied to the Game's state. It is.

Zero type errors says little here: almost everything my game depends on is a string the checker cannot see
(`'coin'`, `'brick'`, `'block'`, `'flag'`, `'door'`, `'spikes'`, `'exit'`, `'poisoned'`, `'hearts'`, `'jump'`,
`'traveler'`, the keys of `on`). See (d).

## Spine

**`world: { kind: 'side-view' }`, alone.** It was obvious: the declaration file describes it as "Run and jump,
seen from the side" and it raises exactly the three actions the assignment names (touch, bonk, fall).

I did not seriously consider another spine. I briefly asked whether `rounds` should wrap the world (a level
as a round, with `out-until-next-round`), and dropped it within a sentence: the assignment says one level,
and elimination is a respawn, not sitting out.

## (b) Five biggest sources of boilerplate or friction

1. **The checkpoint costs three separate pieces** for something every platformer has: a `state` field, a touch
   rule that patches it, and an eliminate rule that places the traveler. Three of my five rules and the only
   state in the game exist for this.
2. **Picking up an item lying in a side-view world is not stated anywhere.** `ThingDef.item` says "Taking it
   moves it", the spine table says acquire = inventory, but side-view raises only `touch`, and only the text
   world has a `take`. I could not tell whether to write a rule or nothing; I wrote a rule.
3. **A thing made from the legend has no id and an uncertain kind.** "Its key is its id — and its kind, unless
   `piece` or `item` names one" is written for `things`. For a legend entry the key is a character. I had to
   pick different pieces for the checkpoint (`flag`) and the exit (`door`) only so `touch: { flag }` would not
   also fire at the exit. Keying `on` by zone name would have been the natural thing.
4. **Placing one extra thing means counting map cells by hand.** The personalized mushroom is
   `at: [33, 4]`; a patch cannot add a character to a map row, so the patch and the map are tied by a pair of
   numbers nobody can check. (I used `.` for empty space in the map purely so I could count columns.)
5. **`fall` and `bonk` each need a rule that says the only thing they could mean.** `fall: c =>
   [fx.eliminate(c.who)]` and `bonk: { block: c => [fx.strike(c.target)] }` are what nearly every side-view
   game will write.

## (c) Escapes

One.

- **`fx.take(who, thing)`** — pick up a thing lying in the world; "not applicable" (harmless, silent) if it no
  longer lies there. Needed for the required case, two travelers touching one coin in one tick. `fx.give`
  states no behaviour for an item that has already moved; read literally the second touch would move the coin
  out of the first traveler's inventory. `fx.move` has the right check but needs a `from` Thing, and nothing is
  a Thing for "the level". A hand guard (`c.world.things('coin').includes(c.target) && fx.give(…)`) would
  rest on a guess about whether a carried coin still counts as "in the world", so I did not use it.
  A side benefit: if the spine turns out to take items on touch by itself, my rule ends "not applicable"
  rather than double-acting.

Things I wanted but did not declare, because the game works without them (they are in (e)):
a stated tie-break for same-tick actions, and a per-traveler "where" value.

## (d) Unclear, surprising, two ways, type errors

Type errors hit: **none** on the real files. The one error I saw was the probe in (a).

Unclear or surprising:

- **Who wins a same-tick tie.** `room.judge: 'arrival'` orders actions by arrival, but two `touch` actions
  raised by the server's own physics in one tick did not "arrive" from anywhere. Seat order? Then seat 1 always
  wins ties. And under `'tick-start'` both touches would be judged against a state where the coin is still
  there, and the file does not say what happens when both then claim the one item. I kept the default.
- **Does the second touch get raised at all** once the coin is in someone's inventory? If the spine drops
  it, `fx.give` is safe and my escape is unneeded. The file does not say.
- **Is `touch` raised once on contact, or every tick while touching?** It decides whether standing on spikes
  costs one heart or all three in a blink, and whether my checkpoint patch is re-applied (and re-printed in
  text) every tick someone stands at the flag.
- **What the library's `spikes` confer, and how it rounds.** I wrote `'^': 'spikes'` and trusted "a spike
  costs 1 in a three-heart game". I cannot see the library amount, and `ThingDef.confers` does not say whether
  a number written there is in the Game's units or the shared scale (its example, `damage: 1`, suggests the
  Game's).
- **Whether `brick` is a material, and whether a head breaks it.** `fx.strike` leaves it to the material. If
  `brick` is missing or too hard, nothing breaks and nothing warns me. `fx.eliminate(c.target)` would be
  certain but would bypass the material's own break.
- **Where stock respawn puts a traveler.** Probably `spawn`. Then my `on.eliminate` rule places them a second
  time; a traveler may be seen at spawn for a moment before the checkpoint.
- **`eliminate: { traveler: … }`** — I keyed by kind because breaking a brick may also raise `eliminate`, and
  I did not want to place a brick at the checkpoint. I am guessing that `'traveler'` works as a table key.
- **`endsOn: 'eliminate'`** — I assume it means the afflicted traveler's own elimination, not anyone's.
- **Poison on a 3-heart scale.** The default pace and the drain per tick are not visible; I accepted them.
  If a drain of 2 in 100 becomes 0.06 of a heart, are hearts fractional?
- **`look`, `hud.health: 'hearts'`, `cues.jump: 'boing'`** — all unchecked strings; `Hud` has an index
  signature, so a misspelled module name passes.

Two ways to say one thing:

- Mushroom: `confers: { poisoned: 1 }` on the thing (pure data, "a conferral named after a condition this
  Game honours afflicts it") or a touch rule with `fx.afflict`. I used the rule, because the mushroom must
  also disappear and data cannot say "used up on touch". A third way is a real item plus `fx.use`.
- Brick: `fx.strike` with a material, or `fx.eliminate`, or `health: 1` plus a conferral.
- Checkpoint and exit: legend entry with `zone`, or `things` entry with `at` (which gets an id).
- Coin: `fx.give`, `fx.move`, or the spine's own acquire — three candidates, none of which states the
  same-tick case.
- Resolve: `{ when, outcome }` data or a function. The data form fitted exactly.

Pleasant surprises: `extend` took the patch with no restating at all; `everyoneAt: 'exit'` is the whole win
condition; double jump is one field.

## (e) What I would change

1. **Side-view takes an `item` thing on touch, by itself**, once, first judged wins, the loser silent. Then
   the coin line and my escape both disappear, and the tie is the framework's to get right in one place.
2. **Respawn at the last `zone: 'checkpoint'` touched, by itself.** That removes `state`, two rules, and the
   double placement. Per traveler or shared could be one word.
3. **`fall` eliminates and `bonk` strikes, by default**, like spikes hurt by default.
4. **Let `on` tables key by zone** (`touch: { exit: … }`), and say what id and kind a legend-made thing has.
5. **State the tie rule for same-tick actions** next to `room.judge`, and offer a fair one (server's draw).
6. **Say whether `touch` is an edge or a level**, and give hazards a stock grace period.
7. **Let a patch place a thing relative to something named** (`at: 'exit'`, or `near`), not only by cell.
8. A metric kind that holds a place or thing, so a per-traveler checkpoint would not need Room state.

## (f) Counts

- Rule functions in `plain.ts`: **5** (coin, flag, bonk block, fall, eliminate traveler). Lines inside them:
  **5** — each is one line with one effect.
- Lines in `plain.ts` that answer one of the six core things: **2** (`vitality`, `resolve`), 4 with the `core: {`
  and `},` around them. Two rule lines also attach to core moments: the coin line (acquire) and the eliminate
  line (where a respawn lands). `fall` raises eliminate but does not answer it.
- Lines in `personalized.ts` that restate something `plain.ts` already said: **0**. (`world: {` and
  `on: { touch: {` reopen keys, but repeat no value.)

## Design decisions I made myself

- **The checkpoint is shared by the Room**, not per traveler. I would choose this for a co-op game anyway
  (the exit needs everyone, so the team advances together), but it is also the only shape the surface makes
  easy, so I cannot fully separate the two reasons.
- **One checkpoint in the level**, so the "touching an earlier checkpoint moves it back" case does not arise.
  With two, the rule would need to know their order.
- **The coin goes to whoever is judged first; the other gets nothing and sees nothing.** One real item cannot
  be split, and a refusal message for losing a coin race would be noise.
- **Poison ends on elimination.** Otherwise a respawned traveler refills, keeps draining, and dies again
  forever. It still leaves the Game with them if they finish while poisoned, as a shared condition should.
- **No score.** Coins are real currency in the inventory; a second number counting the same thing adds nothing.
