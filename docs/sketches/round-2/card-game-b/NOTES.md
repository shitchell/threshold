# NOTES — card-game-b (a Crazy-Eights-like hidden-hand card game)

## (a) Check script lines

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/card-game-b","tsc_errors":0,"plain_lines":29,"personalized_lines":29,"escapes":8}

Run I finished on:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/card-game-b","tsc_errors":0,"plain_lines":29,"personalized_lines":29,"escapes":8}

Zero on the first run made me suspicious that my `extend` overload had collapsed something to `any`, so between
those two runs I ran the check once more with four deliberately wrong lines in `personalized.ts`
(`const p: number = c.state.suit`, `= c.choice`, `= c.state.table.top('x')`, `= c.state.nope`). It reported
`"tsc_errors":4`, one per line, with the state typed `{ table: Cards } & NoInfer<{ suit: string }>`. The types are
real. I removed the probe.

**The zero is not the story. Eight escapes are.** Almost nothing a card game is made of exists in the surface, so
the game type-checks mostly against declarations I wrote myself.

## Spine: which, was it obvious, did I consider another?

**`turns`.** Yes, obvious: "only the seat on turn may act; an accepted act ends the turn" is this game in one line,
and both of my actions (play, draw) each end the turn, so I wrote nothing about turn order.

I did seriously consider two others:

- **`turns` + `rounds`**, because a card player calls one deal a "round", and `rounds` owns exactly what a dealt game
  wants at that boundary: "latecomers watch and join at the next round", per-round renewal, a round counter on the
  HUD. I dropped it: `rounds` runs a fixed `count` of rounds made of clocked steps where everyone acts at once. A hand
  here ends when someone goes out (not on a clock), and the number of hands is open (play to 100). I would have needed
  a `bare` step with `until` on a hand-size metric I would have to mirror by hand, and a `count` of "until resolved",
  which does not exist. The word "round" in my assignment and the word `rounds` in the surface are false friends.
- **The `cards` world kind**, for about ten seconds, because of its name. It is a card-grid view of a hall's doors,
  nothing to do with playing cards. The name is misleading for anyone who arrives wanting a card game.

## (b) Five biggest sources of boilerplate or friction

1. **There is no card table.** No pile, no hand, no deck, no shuffle a rule can ask for, and no private per-traveler
   state except a number or a flag (`visible: 'owner'` is a metric option). The whole game hangs on one escape piece,
   `cards()`, which I had to design (three declarations). Everything the assignment lists under "must include" for
   cards — private hands, counts on the stage, a server shuffle — lives inside that escape, not in my game.
2. **The `turns` spine is very thin compared with `rounds` and the world kinds.** It raises no action (nothing for
   "the match began", so there is nowhere to deal from), its clock can only `pass` or `forfeit`, it has no word about a
   disconnected seat, and it leaves open whether using an item is an act that takes the turn. Three of my eight
   escapes patch `turns`.
3. **`extend()` cannot add Room state.** It can add metrics (`N`) but `S` is the base's. The house rule needs one new
   string (the named suit). I had to overload `extend` to say so. The alternative was declaring `suit: ''` in plain for
   a rule plain does not have.
4. **An action carries one thing and nothing else.** "Play this eight *and* name hearts" is one act with two parts.
   `target` is a thing; `fx.ask` is yes/no and comes after the act (after the turn has ended). I needed `choose` on the
   action and `choice` in the context — two declarations for one need.
5. **A rule sees the Room before its own effects, and a patched rule cannot see what the base rule decided.** "Going
   out" in plain is `hand.length === 1` (the card being played is still in the hand); in the patch I recompute
   `left = hand.length - 1` to find out whether the base rule just dealt a new hand. Both are off-by-one traps. Also
   `c.target` comes back as a bare `Thing`, not the `Card` my `target` function returned, so the patch falls back to a
   tag (`c.target.is('8')`) to learn what was played.

## (c) Every escape and why

Eight declarations, six needs.

| # | Declaration | Why |
|---|---|---|
| 1 | `function cards(o)` | A deck as Room state, shuffled and dealt by the server at the start. The only state piece is `board()`; a rule has no dice; `draw` exists only for round entries. Dealing as data also covers the missing "match began" action. |
| 2 | `interface Cards` | Private hands: faces only on the holder's surface, backs and a count everywhere else, pile tops on the stage. Plus the effect builders (`draw`, `move`, `deal`) — `deal` and the dry-stock reshuffle are the server shuffling. |
| 3 | `interface Card extends Thing` | A rule must compare suits and ranks and add up a hand. A `Thing` has `is(tag)`, which can test a suit but cannot read one. |
| 4 | `GameDef.away` | A seat that disconnects on its turn. "Grace for disconnects" is promised, but nothing says what a turns Game does when grace runs out with that seat still on turn. With no turn clock, plain would wait forever. |
| 5 | `GameDef.onTimeout` | "A turn timer that draws for you." `turns.onTimeout` is `'pass' \| 'forfeit'`; I wanted the word `'draw'` — any action of mine. The union cannot be widened, so it is a key beside `turns`. |
| 6 | `Action.choose` | Naming a suit as part of playing an eight. |
| 7 | `Ctx.choice` | The read side of 6. |
| 8 | `extend` overload | A variant that adds Room state. |

1–3 are one need seen three ways (a card table); 6–7 are one need.

## Decisions I made (mine, not the owner's), with my reasons

- **The apple means "a snack instead of a card": eating it on your turn is your act, so you pass without drawing.**
  Health does not matter in a card game (`vitality` stays `na`, the turns default), so by default the apple would be
  refused and kept. I chose to give it a small meaning because cross-game items are the point of Threshold and a pass
  is a real but minor favour in a game where drawing hurts. The amount (20) is ignored. The rule body is only an
  `fx.say`; the mechanics come from the verb (the apple is used up) and from the spine (an accepted act ends the turn).
  This leans on two things the surface does not state — see (d).
- **A disconnected seat is passed over (`away: 'pass'`), not forfeited.** A match to 100 runs many hands; a phone that
  dies should not cost a family player their score. Their hand stays theirs, their cards still count against them if
  someone goes out, and they pick up where they left off. In personalized, the 20-second clock draws for them during
  grace, then `away` takes over (otherwise the clock would bury an absent player in cards).
- **A player who leaves on purpose forfeits (the turns default), and I wrote no `on.exit`.** Their cards simply sit out
  until the next `deal()`, which gathers all 52. One less rule.
- **Drawing ends your turn; you may draw even when you could play; one card.** The simplest reading of "you play a
  matching card, or you draw", and it fits "an accepted act ends the turn" without bending anything.
- **Five cards each; ace 1, faces 10, others their pips. Eights are not worth 50,** even in the personalized variant —
  the assignment's house rule says wild and names a suit, nothing about scoring.
- **`enter: 'lobby'`** rather than the turns default `'seat'`: a dealt game needs everyone present before the deal.

## (d) Unclear, surprising, two ways to say one thing, type errors

Unclear or surprising:

- **`turns: 'alternate'` for six seats.** The only bare word is `'alternate'`, which reads as two players. I assumed it
  means "seats in order". (`turns: {}` would also type-check — two spellings of "default turns".)
- **`exit: 'forfeit'` with more than two seats.** "Leaving hands the match to the others" is clear for two. For five,
  do the other four play on, or does the Room end with four winners? I assumed they play on and the last seat wins.
  If it ends the Room, my game is wrong and I need `exit: 'leave'` plus a function-form `resolve`.
- **When does a turns Game begin, and is anything raised?** `'seat'` vs `'lobby'` differ in waiting, but neither says
  what starts play. No `start` action exists for `on`. I side-stepped it by making the deal data.
- **Is using an item an act under `turns`?** I rely on "only the seat on turn may act" and "an accepted act ends the
  turn" both covering an item use. Neither sentence mentions items. If item uses are free actions, my apple does
  nothing at all.
- **What units does a conferral arrive in where vitality is `na`?** "Already in this Game's units" — there is no scale
  here. I ignore the amount, so it did not bite.
- **"A value per traveler is a METRIC."** A hand is a value per traveler, and my `cards()` piece keeps it in Room
  state, as `board()` keeps each seat's stones. The other design — a list-valued metric kind, `hand()`, with
  `visible: 'owner'` — follows the rule but needs effects that move cards between state and a metric. I do not know
  which the framework would prefer; the rule and the `board` precedent point opposite ways.
- **`visible: 'owner'` hides everything.** A hand needs a third setting: the owner sees it, everyone else sees how many.
- **Resolve is checked after the action, so the winning play deals one hand nobody plays.** Harmless, but it prints.
- **`interpret.vitality` whose rule is just a sentence.** It works only because "a meaning exists" is what makes the
  verb go ahead. An empty rule `() => []` would mean the same and read as a bug.

Two ways to say one thing:

- **The "last card!" sound.** (1) `fx.cue('last-card', who)` with the sound found by folder; (2)
  `fx.raise('lastCard')` with `cues: { lastCard: 'last-card' }`, since `cues` is keyed by "the action or effect it
  plays on". I used (1), and still wrote a `cues` entry, only to give it a line for the text client. Whether an
  `fx.cue` name needs a `cues` entry at all is not stated.
- **Custom card backs.** `pieces: { card: { back: 'tartan' } }`, or `look: 'tartan'`, or a file dropped in the folder
  with nothing written. I used `pieces`; its options are `Record<string, unknown>`, so `back` is unchecked and may not
  be a real option.
- **Card identity.** My escape gives a card `suit`/`rank` fields *and* suit/rank tags, because `c.target` is a bare
  `Thing` and only `is()` survives the trip. One of the two should not be needed.
- **Data or function `resolve`.** The data form was a clean fit (`anyone: score atLeast 100`); no complaint.

Type errors hit: **none in my own code** (first run was clean). I expected two and got neither: the `extend`
overload (it resolved, and the base overload's failure fell through quietly) and `flatMap`. The four probe errors
above were deliberate.

Things the checker could not see, that I am trusting: the `cards` piece's ids (`'8H'`), the tag `'8'`, the item
conferral name `vitality`, the `pieces.card.back` option, and the two `WRITE IT`/core answers (`resolve` is written).

## (e) What I would change in the API

1. **Ship a card-table state piece** (deck, named piles, per-seat hands, server shuffle, private-by-default hands
   with public counts). More generally: let any state piece, or a list-valued metric, say who may see it —
   `'everyone' | 'owner' | 'owner, count to others'`.
2. **Give `turns` what `rounds` has.** Make it an interface so it can be extended; `onTimeout` takes
   `'pass' | 'forfeit' |` an action name; an `away` answer for a disconnected seat on turn; a raised `start` (and
   ideally a "hand"/"deal" boundary where latecomers join); a plain word for "seats in order" that is not `alternate`.
3. **Say what `forfeit` means with more than two seats**, and whether an item use is an act under `turns`.
4. **Let `extend` add state**, the way it adds metrics.
5. **Let an action take a choice** besides its target (`choose` → `c.choice`), or let `target` return typed things
   that come back typed as `c.target`.
6. **Give a patched rule the result of the base rule**, or give every rule an "after my effects" view, so "did that
   play empty the hand?" is not arithmetic on a stale hand.

## (f) Counts

- **Rule functions in `plain.ts`: 3** — `play.do` (8 lines inside), `draw.do` (inline, 1 effect), `interpret.vitality`
  (inline, 1 effect). **10 lines** in all. Not counted: `play.target`, a legal-target lister, 2 lines inside; it is
  code but not a `Rule`.
- **Lines in `plain.ts` answering one of the six core things: 1** — the `core` line (`enter: 'lobby'` and the
  `WRITE IT` `resolve`). `away: 'pass'` (1 line) is exit-adjacent but is not one of the six. `interpret.vitality` is an
  item meaning; the vitality answer itself stays the spine's `na`.
- **Lines in `personalized.ts` restating plain: 3** — the body of the replaced `play.target` (the `top` lookup, and
  the filter whose `card.suit === … || card.rank === top.rank` half is plain's test), because a target function can
  only be replaced whole, not added to. Plus 2 lines of path (`actions: {`, `play: {`) to reach it.
