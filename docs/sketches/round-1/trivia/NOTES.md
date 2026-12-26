# Notes — Family Trivia

## (a) Line counts

Non-blank, non-comment lines, counted by hand (nothing was run).

| File | Lines | Of which |
|---|---|---|
| `plain.ts` | 49 | 5 import · 7 question data · 6 core keys · 4 metrics · 5 scene · 15 phases and rules · 7 name, surfaces, round count and brackets |
| `personalized.ts` | 11 | 2 import · 2 wrapper · 7 overrides (one line per customization, plus `eliminate`) |

Only the scene mapper, three handlers and one interpretation in `plain.ts` are code. The rest is
data.

### What I expect the defaults to do in plain

- **Apple.** Not a default: the game interprets it. Anything conferring vitality grants one extra
  guess for the current question, whatever the amount, and the apple is destroyed because its verb
  is `consume`. It must be eaten *before* the guess it rescues (see friction 4). Outside the `ask`
  phase, or once the player has solved the question, it is refused and not used up.
- **Pistol at a card.** The game says nothing about weapons. I expect: the shared `shot` cue plays
  on every surface; 30 damage reaches the card's material; glass shatters and the shared `break`
  cue plays; the card stays shattered and unreadable on the TV until the next round makes fresh
  cards. No score or guess changes. The phone button for that card still works and still shows the
  answer text, so the shot is cosmetic vandalism. A shot at another *player* ends as "not
  applicable" because vitality is `na`. This is one of two possible readings of the brief; the
  other is "nothing happens, can't use that here" (see d-2).

## (b) Five biggest sources of boilerplate or friction

1. **The six core declarations.** Six of 49 lines, and none carries new information: three are
   `na`, `enter` is the join policy under another name, `resolve` restates what a score-ranked
   round game obviously does, and `exit: leave` is the only possible answer here. I folded the join
   policy into `enter` so it is at least not said twice, but that was my choice, not the brief's.
2. **Who sees what is nowhere.** The whole point of this game is a public screen and private
   phones, yet I never wrote a single visibility rule. It all hangs on unstated defaults: game
   metrics are owner-only, `score` is public, a cue addressed to `me` reaches only my surfaces, and
   one opaque word (`sharedScreen()`) moves the pick buttons off the TV. If any of those defaults
   is different, the game leaks answers and nothing in the file would show it.
3. **Logic cannot read its own writes.** Handlers return effects and never see the result, so "has
   everyone answered now?" cannot be asked inside `answer`. I had to push it into a declarative
   `until: everyone('guesses', 0)` — an aggregate trigger the brief does not describe. The same
   limit forced the `spend` trick: instead of `if (me.guesses < 1) refuse()`, the action leans on
   an effect *failing* to undo itself.
4. **Timers and round bookkeeping, hidden behind an invented `rounds`.** The file is short only
   because I assumed a round/phase manager. Without it I need `after(20, 'reveal')` timers, a way
   to cancel the stale one when everyone answers early (otherwise question 1's timer cuts question
   2 short), an `open` flag guarding every handler, and a reset effect per round: roughly 10 more
   lines and one easy-to-miss bug. Even with it there is a design wart: the phase ends the instant
   everyone is out of guesses, so an apple eaten *after* the last wrong answer is too late.
5. **Behaviour is far harder to personalize than looks.** Hearts, card look, sound and refusal took
   one data line each. "A wrong answer costs a heart" took a five-level path
   (`rounds.phases.ask.on.wrong`), an invented `also()`, and only worked because I had split
   `answer` into `right` / `wrong` follow-on actions in `plain.ts` — which I did partly with the
   personalization in mind. A plain game written without that foresight would have to be rewritten,
   or its `answer` handler wrapped and its right/wrong test recomputed.

## (c) Things I had to invent that the brief did not cover

- **A round/phase manager** with phase durations, early-end predicates, and handlers that exist
  only inside a phase. The brief offers "turn-based" or "ticked"; this game is neither — everyone
  acts at once against a deadline.
- **Aggregate conditions** (`everyone(metric, value)`). Triggers in the brief are per traveler.
- **Metric types with failure behaviour** (`budget`: spending from empty *fails*; contrast health,
  which presumably clamps). And **`renew: 'round'`**, a metric that resets itself.
- **Metric and cue visibility** (owner-only, public, addressed to one traveler).
- **Action timestamps.** "Fastest scores most" needs time inside pure logic; I assumed the action
  carries when it happened and exposed it as `phase.left`.
- **Player-invocable vs internal actions.** `right` and `wrong` must not be sendable by a client. I
  assumed only actions bound to a control or `pick` can come from a surface.
- **Pick-to-button mapping.** Pieces in the TV scene become buttons on phones.
- **Aiming an item from a phone at something on the TV** (a target picker).
- **Who destroys a consumed item**, and that a refused use does not consume it.
- **Where "shattered" lives.** The scene is a pure function of state, so breakage must be kept by
  the framework per piece, and something must say when a piece is "new" again (I said: each round).
- **A text line for every cue**, so the text client can print "Wrong." without game code.
- **`extend` / `also`** for writing a variant as a diff.
- **Refusal by item tag** (`refuse: { weapon: ... }`), ordered before material reactions.
- **Scene layout default** (a list is a row) and the lobby, ranking, scoreboard and timer being
  drawn with no request.
- **Shared `right` / `wrong` cues** in the library. Without them the custom sound has nothing to replace.

## (d) Where two ideas in the brief overlapped or pulled against each other

1. **"Silence is a load error" vs "if a default could exist, write nothing".** The six core keys
   are the one place the second rule is suspended, and they are the most boilerplate-like lines in
   the file.
2. **"Affordances your Game does not interpret do nothing" vs "glass shatters".** A pistol fired at
   a glass card hits both sentences. Either the shot is refused (and materials never react to
   carried weapons unless every game opts in, which guts "compatible by default"), or the world
   reacts on its own (and a quiz with no opinion about guns gets its props shot up). I assumed the
   second and then needed `refuse: { weapon }` to switch it off.
3. **Room state vs Room-scoped metrics.** Both can hold "guesses left for this player". I ended up
   declaring *no* Room state at all: everything per-player became a metric (to get HUD, text,
   triggers and failure for free) and everything else lived in `rounds`. If that is normal, "Room
   state" is mostly for boards.
4. **Three words for one idea.** `vitality` is a core question ("does health matter?"), `vitality`
   is what an apple confers, and `health` is the metric. `plain.ts` says `vitality: na` and
   `interpret: { vitality: ... }` in the same file, which reads as a contradiction.
5. **"One real value, no copies" vs three lives in a party game.** As assigned, the hearts are the
   traveler's real health. So a family quiz permanently hurts a survival character; a traveler
   arriving at 20 health starts with one heart and is out on the first mistake; and I cannot reset
   everyone to three hearts without turning the quiz into a free heal. What the author wants is
   "three fresh lives that look like health", which the brief says should be an own metric — but
   then it is not the shared health metric and other games' medkits mean nothing.
6. **Apple vs hearts in the personalized game.** Once hearts are on screen, a player expects
   "vitality +20" to heal (and by "compatible by default" it would: +0.6 of a heart). The game's
   interpretation silently replaces that with an extra guess. One conferral, two reasonable
   meanings in the same Room, and only one can win.
7. **"Cues never change state" vs "wrong answer" as the natural hook.** The sound and the lost
   heart hang off the same event, but one is a cue and the other must be an action, so the event
   has two names in two namespaces (`cue('wrong')` and action `wrong`).
8. **"The primary surface controls" vs a TV nobody controls.** Here the TV shows and the phones
   control. The Surface definition does not say whose session the TV belongs to or whether each
   phone is a companion of the TV or a primary of its own player.
9. **Text-client parity vs speed scoring.** An agent can see and do everything, but its score
   depends on reply latency. Rule 6 holds on paper and is unfair in practice.
10. **Triggers are data so the door can warn — but my elimination rule is default data I never
    wrote.** The door warning works only if "vitality applicable" implies the trigger. If a game
    must write it, that is a seventh mandatory line.

## (e) What I would change in the model to make this game simpler

- **Let a declared policy answer a core question, and let `na` be the default with a visible
  notice instead of a load error** — or accept one line, `na: ['eliminate', 'acquire', 'vitality']`.
  Plain would drop from six core lines to three or four.
- **Make rounds and phases a built-in piece** beside the turn manager, with deadlines, early-end
  predicates and per-phase handlers. It is the shape of every party game and it removes all timer
  code.
- **Merge per-player Room state and Room-scoped metrics into one thing**, and make visibility
  (`owner` / `everyone`) a property of it.
- **Name things once:** call the core question `health`, and let items confer `health +20`.
- **Settle the world-vs-rules split in one sentence**, for example "the world always reacts
  physically; rules react only when interpreted; a game can refuse by tag". Then the pistol case
  has one answer.
- **Allow a game to borrow a shared metric for the length of the Room** — start at its own
  ceiling, write back nothing (or a stated amount) on exit. It bends "no copies", but it is what
  three lives in a quiz actually wants.
- **Give events one name.** Let a game declare `events: ['right', 'wrong']`; raising one plays the
  cue of that name by default *and* is a place a variant can attach effects. Then `plain.ts` would
  not need the `right` / `wrong` handlers split out in advance, and `also()` would have an obvious
  home.
- **Let handlers see "after".** Either a post-apply predicate hook (what `until` is) offered
  generally, or let effects be chained on the projected state. This removes the `spend`-must-fail
  trick.
- **Lean on "not applicable".** If `plain.ts` had written `hurt(me, 1)` in `wrong`, it would have
  been harmless while vitality was `na`, and the personalized file would need no logic at all. That
  is a strong property of the effect model and worth making an explicit pattern — though it needs
  an answer to "1 of what?" when no ceiling is declared.
