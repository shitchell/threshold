# Notes — card-game-a (Crazy Eights, hidden hands, 2–6 seats)

## (a) Check script lines

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/card-game-a","tsc_errors":0,"plain_lines":27,"personalized_lines":25,"escapes":7}

Run I finished on (after one comment-only edit to `ESCAPES.d.ts`):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/card-game-a","tsc_errors":0,"plain_lines":27,"personalized_lines":25,"escapes":7}

Zero on the first run is less good news than it looks. The hard half of this game — the cards —
is typed by declarations I wrote myself in `ESCAPES.d.ts`, so the checker was mostly checking my
game against my own escape. The 27 lines of `plain.ts` are honest only if a `deck()` piece with
those defaults exists.

## Spine

**`turns`.** It was obvious: the brief says "Turns let one seat act at a time", the table gives
`turns` exactly the answers a card table wants (seat, forfeit, and `na` for eliminate, acquire and
vitality), and the only thing left to write was `resolve`, which the data form did in one line.

I did seriously consider **`rounds` + `turns`**, because a *deal* is a round in every sense the
framework cares about: a round counter for the HUD, a per-round reset, and above all the late-join
boundary ("latecomers watch, then join at the next round" is exactly what a card table does with
someone who arrives mid-hand). I dropped it because `rounds` could not be made to fit:

- it wants `count` or `each`, and "play to 100" has no known number of deals;
- its steps are "everyone at once against a clock", and a deal is one seat at a time with no clock;
- no step kind raises a "round started" action to deal on, and no effect ends a round from a rule
  (`until` takes a metric test, so I would have had to keep a hand-size metric in step by hand).

So a deal is not a round as far as the framework knows, and I lost the round counter and the
late-join boundary. A latecomer is instead dealt a hand as they sit down (a default of my `deck`
escape). That is a rule I chose because the spine gave me no boundary, not because it is the best
rule.

I also glanced at the `cards` world kind and the `card` library piece. Neither is playing cards:
`cards` is a flat layout of things for `views`, and `card` is a drawable piece. The names promised
more than they hold.

## (b) Five biggest sources of boilerplate or friction

1. **There is no hidden, structured, per-traveler state.** `state` is per Room and has no privacy;
   a metric can be `visible: 'owner'` but is a number or a flag. A hand of cards is neither. The
   whole game therefore rests on an escape (`deck`, `Deck`, and `suit`/`rank` on a Thing), and so
   would every card, tile or secret-role game.
2. **The `turns` spine is one line of type and says almost nothing.** It raises no actions, has no
   start moment, cannot be told whose turn it is, knows only `'pass' | 'forfeit'` on a timeout, is
   silent on a disconnected seat, and is an inline union so it cannot be extended from outside.
   "An accepted act ends the turn" also rules out any two-step turn.
3. **`extend()` cannot add Room state.** It can add metrics (`N`) but `S` is fixed to the base's,
   so a house rule that has to remember one thing (the named suit) needs an escape, or a fake
   metric, or a field planted in plain for the variant's sake.
4. **An action carries a target and nothing else.** "Play this eight and name spades" is one act
   with a card and a word. `fx.ask` is yes/no. I needed `choose` on the action and `choice` in the
   context.
5. **A patch replaces functions whole.** Rules get `{ also }`, but `target` (which is where the
   legality of a play lives) does not, so the wild-eights patch restates plain's whole matching
   rule to add `rank === '8'`. Related: a rule sees only the state *before* its own effects, so
   "this play empties the hand" is `hand.length === 1` and "last card" is `hand.length === 2`,
   both off by one from how the rule reads aloud.

## (c) Escapes

Seven declarations, five needs.

| Declaration | Need |
|---|---|
| `function deck(o?)` | A deck of cards as a state piece: server-shuffled draw pile, face-up discard pile, a hidden hand per seat; shows faces to the owner and counts to everyone else, stage included. Nothing in the surface is private per traveler, shuffles, or draws differently per surface. |
| `interface Deck` | The read side and effect builders of the above (`hand`, `top`, `points`, `deal`, `draw`, `discard`, `bury`), as `Board` is to `board()`. |
| `Basics<M>.suit`, `.rank` | A rule must compare a card to the top discard; a Thing has only id, kind and name. Parsing `'8H'` would be hand-building. |
| `GameDef<S, M>.idle` | Two needs, one key. Plain: what a turn does when its seat has disconnected (draw for them; they keep seat and hand). Personalized: the timer "draws for you", and `turns.onTimeout` knows only `'pass' \| 'forfeit'`. The word I wanted was an action's name: `onTimeout: 'draw'`. |
| `Action<S, M>.choose` | Personalized: naming a suit as part of playing an eight. |
| `Ctx<S, M>.choice` | The read side of `choose`. |
| `function extend(…)` overload | Personalized: a patch that adds Room state (`state: { suit: '' }`). |

The disconnect and the apple, which the assignment asked me to decide:

- **Disconnect on your turn.** The table waits out the stock grace, then `idle: 'draw'` draws a
  card for the absent seat and the turn moves on, every time round, until they return or leave.
  They keep their seat and hand. If they leave for good, `on.exit` puts their hand under the draw
  pile so the deck stays whole, and the stock `forfeit` does whatever it does.
- **The apple.** It means nothing here, on purpose, and plain writes nothing: the `turns` spine
  answers vitality `na`, so `vitality +20` has no meaning, and the player gets the stock "can't use
  that here". A fair card game played to 100 should not be tilted by what someone carried in. The
  inventory still shows the apple. I assume a refused use does not eat it.

## (d) Unclear, surprising, two ways to say one thing, type errors

Type errors hit: **none** — see the caveat under (a). I avoided two before running by reading the
types: `state` in an `extend` patch (would be an excess-property error, hence the overload), and
`flatMap` (I cannot see the lib target, so I used `reduce`).

Unclear:

- **`turns: 'alternate'`** is the only way to say "turns, defaults" other than `turns: {}`. For six
  seats "alternate" reads wrong, and there are two ways to say the same thing.
- **`exit: 'forfeit'` with more than two seats.** "Leaving hands the match to the others" — do the
  others play on, or does the Room resolve? I assumed they play on.
- **Is `exit` raised when a disconnect's grace runs out**, or only on a deliberate leave? Does the
  turn pass if the leaver was on turn? The declaration file never mentions disconnects.
- **When does play begin** under `enter: 'seat'` with `players: [2, 6]`? There is no start action
  to deal on. I pushed the first deal into the deck piece ("happens by itself when play begins").
- **Is `enter` raised for a watcher?** If so, an `on.enter` deal would hand cards to spectators,
  which is why I did not deal there.
- **Who leads after a new deal?** The turn simply continues. The table rule (the seat after the
  dealer leads, and the deal rotates) cannot be said: no effect sets the seat on turn.
- **Item use and turns.** Is eating an apple an "act" that ends the turn? May it be done off turn?
  Is a refused use consumed? Moot here, since the use is refused, but a game that gave the apple a
  meaning would have to guess.
- **Where does a legal-target list go?** `play.target` is computed from a hidden hand. "Drives
  taps, highlights, refusal and the command" — if the stage highlights targets, it leaks the hand.
- **`fx.say` can leak.** Nothing stops a rule naming a hidden card to the whole Room.
- **Does a `Cue`'s `text` fill `{who}`** the way `fx.say` does? I wrote it as if it does.

Two ways to say one thing:

- **A custom sound on a moment of my own:** `fx.cue('last-card')` plus `cues['last-card']`, or
  `fx.raise('lastCard')` plus a cue keyed by that action. I used `fx.cue`; nothing says a name
  given to `fx.cue` is looked up in `cues`.
- **Custom card backs:** a `pieces.card` option (`back: 'tidepool'`, which I guessed — the options
  are `Record<string, unknown>`, so the checker accepts any word), a `look` flavor, or just a file
  dropped in the right folder. Three candidates and no way to tell which is meant.
- **Resolve:** `'by-score'`, the `{ when }` data form, a function, or `fx.resolve` in a rule. The
  data form was clearly right here, and pleasant.

Surprising:

- The data `resolve` is checked after the action, so the play that reaches 100 also deals a fresh
  hand that nobody will play. Harmless, but the text client prints a deal just before the result.
- `Num<T>` means any numeric field I add to `Basics` becomes a legal target of `fx.add`. I kept
  card points off the Thing (`Deck.points(who)`) for that reason.

## (e) What I would change

1. **Ship a `deck()` state piece** beside `board()`, and under it a general idea of **state with an
   owner** (visible to one traveler, counted for the rest). That one addition turns this game from
   "mostly escape" into 27 real lines.
2. **Make `turns` an interface with real options:** `onTimeout` taking an action name; a stated
   answer for a disconnected seat (`away: 'wait' | 'pass' | 'forfeit' | <action>`); an effect to
   keep the turn (`fx.again()`) or to set it; a documented `start` action. And replace
   `'alternate'` with something that reads right for six seats.
3. **Let `rounds` and `turns` combine properly:** a round with no fixed count, ended by a rule
   (`fx.endRound()`), which raises `round` at its start. Then a deal is a round and the counter,
   the reset and the late-join boundary come free.
4. **Let `extend()` add state**, as it already adds metrics.
5. **Give actions parameters** beyond one target — a `choose` list at least — with a text form.
6. **Give `target` an `{ also }`-like patch** (`{ or: … }` / `{ and: … }`), or let an action state
   legality as a predicate on a candidate (`fits: (c, card) => boolean`) that a patch can widen.
7. **Say in the file what happens on disconnect**, and which actions the `turns` spine raises.

## (f) Counts

- **Rule functions in `plain.ts`: 3** (`play.do`, `draw.do`, `on.exit`), **11 lines** inside them
  (9 + 1 + 1). One more function, `play.target`, is a target list rather than a rule: 1 line.
- **Lines in `plain.ts` that answer one of the six core things: 2** — `on: { exit … }` (exit) and
  `core: { resolve … }` (resolve). `turns: 'alternate'` answers the other four by declaring the
  spine, and `idle: 'draw'` is arguably an exit-adjacent line (a seat that is absent, not gone).
- **Lines in `personalized.ts` that restate plain: 5** — the whole `play.target` function
  (lines 11–15), rewritten to add `rank === '8'` and the named suit to a match plain already made.
