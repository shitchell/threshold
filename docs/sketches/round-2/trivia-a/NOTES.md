# Glass Quiz (trivia-a) — notes

## The spine

**`rounds`**, alone. It was obvious: the brief's line "ready-made steps ask everyone privately,
poll, and reveal" and the `poll` step's own options (`right`, `costs`, `of: 'glass'`) describe this
game almost word for word, and the spine table gives lobby entry and a by-score ending for free.

I did seriously consider **a world + rounds**, for one reason: the assignment says the answer cards
are *physical objects in the scene* and one of them gets shot. My first instinct was to declare four
`ThingDef`s (`piece: 'card', of: 'glass'`) in a `cards` world or a `views.stage`, so that there was
something definite to aim at. I dropped it when I read `poll.of` ("material of the choice cards"),
which implies the poll already makes its cards as things. That is a leap of faith, though: nothing
says those cards are Things, what their kind or ids are, or that an item can target them (see (d)).
`turns` was never a candidate.

## (a) Check script output

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/trivia-a","tsc_errors":0,"plain_lines":38,"personalized_lines":11,"escapes":1}

Run I finished on (after renaming the steps `question`/`answer` to `guess`/`reveal`):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/trivia-a","tsc_errors":0,"plain_lines":38,"personalized_lines":11,"escapes":1}

Zero errors on the first run is less reassuring than it sounds: nearly every name I could have got
wrong is a plain `string` (see (d)), so the checker had little to catch.

## (b) Five biggest sources of boilerplate or friction

1. **"One extra guess" cost most of the game's code.** A budget metric, a `solved` flag, zeroing the
   budget on a right answer, and a guarded rule for the apple — two metrics and two of the three
   rules exist only so that an apple can mean "guess again" without also meaning "score twice".
2. **A rule cannot tell which step is running** (the one escape). The step-level `interpret` is the
   data way to scope a meaning to a step, but it excludes exactly the player who needs it.
3. **Names with nothing behind them.** `'card'` (the kind of a poll's choice cards), `'glass'`,
   `'hearts'`, `'sad-trombone'`, `'stained-glass'`, `'weapon'`, the cue name `wrong`, and the whole
   of `pieces.card` are strings or `unknown`. I guessed every one; none is checked or discoverable.
4. **Speed scoring is by hand, on an assumption.** `Math.ceil(c.left)` works only if `right` is
   raised at the moment of the pick, not at the reveal. The poll does not say when it raises.
5. **The pistol needed a rule for the most stock thing there is.** "A blow lands on what was aimed
   at" has no stock word (`Stock` has no `'strike'`), and the unasked meaning of `damage` does not
   apply because a rounds game has no health. And once written, what a shattered card does to the
   poll is undefined.

A smaller sixth: adding one rule to one step in the patch is four levels deep
(`rounds: { steps: { guess: { on: { wrong: … } } } }`).

## (c) Escapes

One.

- **`Ctx.step: string`** — the id of the running step. The apple's extra guess is only worth
  something while the question is open; eaten in the lobby or the reveal, `renew: 'round'` wipes it
  and the apple is gone for nothing. The rule must refuse it there, and for that it must know the
  step. I tried three things in the surface first:
  - the step's own `interpret` — holds only "for travelers who can still act in it", and a player
    who has just spent their last guess cannot;
  - a flag flipped at step start and end — no action is raised when a step starts or ends;
  - `c.left` being finite — the reveal has a clock too.

Things I needed and did **not** escape, because what is missing is a statement, not a type:
what a struck choice card does to its poll, and whether a step stays open for a player who is out
of guesses but holds an apple. Both are in (d).

## (d) Unclear, surprising, two ways to say one thing, type errors

**Type errors hit:** none. Both runs reported 0.

**Unclear**

- **What is a poll's choice card, as a Thing?** `of: 'glass'` says the cards have a material. I
  assumed each is a Thing of kind `'card'`, named after its choice, that an item can target with
  `target: 'card'`. None of that is stated.
- **What does a shattered card do to the poll?** I assumed: the card is gone, nobody can pick it
  any more, picks already made on it stand, and if it was the right one nobody else can be right
  this round. The file says only "glass shatters".
- **When is `right`/`wrong` raised** — at the pick or at the reveal? My scoring needs "at the pick".
- **Who hears `right`/`wrong`?** The answer is private, but the cue "plays". If it plays on the
  stage it leaks. I also add score at the pick, so the score meter on the TV moves mid-question.
- **With `costs`, what is a pick?** Can the same player pick twice, pick the same card twice, keep
  picking after being right? I assumed yes to all, which is why `solved` and the zeroing exist.
- **"The step also ends when nobody can still act."** If the last player out guesses wrong, does
  the step close at once even though they hold an apple that would let them act? I assumed it does,
  which means the apple fails in exactly that case. I left it as an accepted edge, not a design.
- **Does a refused use count against `once: 'round'`?** I assumed not.
- **Does `renew: 'round'` run before round 0?** I assumed yes (so a lobby apple would be wasted).
- **Does a `reveal` end by itself?** I gave it `lasts: '5s'` because I could not tell whether a
  default exists.
- **Rounds with health.** The table says rounds answers eliminate with `na`. The personalized game
  turns vitality on, which brings "health reaches 0 → eliminate". I wrote `eliminate: 'spectate'`
  without knowing whether the loader would otherwise have refused the Game as a contradiction, or
  quietly picked something.

**Surprising**

- **Turning health on changes what items mean.** In plain, `damage` and `vitality` have no unasked
  meaning (no health). In personalized they gain one — but plain's `interpret` already claimed both
  keys, so the apple still grants a guess and never heals a heart, which a player looking at three
  hearts will not expect. Had plain not written `interpret.damage`, a patch that only adds hearts
  would have made the pistol hurt other players in a family quiz. A presentation-sounding patch
  ("show lives as hearts") silently moves rules.
- **The step key is the id, the on-screen label and the text command.** I renamed `question` to
  `guess` for the text client's sake.
- **`refuse` is checked before `interpret`**, so the personalized weapon refusal cleanly switches
  off plain's card-shooting with one line. That was pleasant.

**Two ways to say one thing**

- The pistol: `damage: 'hurt'` (the comment hints 'hurt' falls back to a strike on a thing without
  health), a rule returning `fx.strike`, or — only where health is on — nothing at all.
- "Only in this step": the step's own `interpret`/`on`, or the top-level ones with a guard.
- The card's look: `poll.of`, `materials.glass`, `pieces.card`, and `look`. I used three of them and
  could not say which a real author should reach for first.
- Out of lives: vitality's built-in trigger, or a hand-written `triggers` entry on `health`.
- The ending: say nothing, or `core.resolve: 'by-score'`.

## (e) What I would change

- **Let the poll own "guess until right".** With `right` and `costs` together, a right pick should
  finish that picker. That deletes the `solved` flag and both `fx.set` calls.
- **Give a meaning a `during`** (a step id), holding for everyone seated — or drop the "who can
  still act" clause from the step's `interpret`. Either removes my escape.
- **Count a usable carried item as "can still act"**, so a step does not close on a player who
  could still eat their way back in.
- **A data form for "confers one of a metric"**: `vitality: { add: 'guesses', by: 1 }`. Then the
  apple is data, the door can print what it does, and the text client can list it truthfully.
- **Speed scoring as a poll option** (`score: 'speed'`, or points from/to), with the raise timing stated.
- **A stock `'strike'`**, and one sentence on what a struck choice card does to its poll.
- **Say what a step makes**: the kind and ids of a poll's cards, so `target` can name them.
- **Typed names** for materials, pieces, HUD styles and stock cues, or at least a listed vocabulary.
- **A sentence per meaning** (`says: 'one extra guess'`) for the door and the text client.

## (f) Counts

- Rule functions in `plain.ts`: **3** (`guess.on.right`, `interpret.vitality.do`,
  `interpret.damage.do`). Lines inside them: **3**, one each.
- Lines in `plain.ts` that answer one of the six core things: **0**. All six come from `rounds`.
  (`players: [2, 8]` sets the lobby's threshold but is not a core answer.)
- Lines in `personalized.ts` that restate something `plain.ts` already said: **1** — the path
  `rounds: { steps: { guess: { on: …` names plain's step again to reach it. No value is repeated.
