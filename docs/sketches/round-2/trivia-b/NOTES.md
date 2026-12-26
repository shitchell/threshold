# trivia-b — notes

## (a) Check lines

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/trivia-b","tsc_errors":0,"plain_lines":35,"personalized_lines":10,"escapes":2}

Run I finished on (identical; the code did not change between them):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/trivia-b","tsc_errors":0,"plain_lines":35,"personalized_lines":10,"escapes":2}

Zero on the first run says less than it looks. Most of what could be wrong in this game is a string the checker cannot
see: `'card'` as the kind of a poll's choice card, `'hearts'`, `'sad-trombone'`, the keys inside `pieces.card`, the cue
name `wrong`, the tag `weapon`. Ten of the 35 plain lines are the question bank.

## Spine

**`rounds`**, with two ready-made steps: a `poll` with a right answer, then a `reveal`.

It was obvious. The brief's sentence "ready-made steps ask everyone privately, poll, and reveal" and the `Rounds`
comment "Public state shows on the stage; each traveler answers on their own surface" describe this game almost word
for word, and the spine table gives lobby and by-score ranking for nothing.

I did seriously consider one other: **a world + rounds**, because the assignment says the answer cards are "physical
objects in the scene". With a world I would place four `ThingDef`s (`piece: 'card', of: 'glass'`) and so know their
ids and kinds for certain when the pistol aims at one. I dropped it for three reasons: `poll.of: 'glass'` already
says the choice cards are glass pieces; no world kind is a quiz stage (side-view, arena, first-person, text, hall and
cards are all places a body walks around); and with my own cards I would be rebuilding the poll by hand out of touches.
The price of staying on `rounds` alone is friction 2 below: the poll's cards are things I can aim at but cannot name.

## (b) Five biggest sources of boilerplate or friction

1. **A rule cannot tell which step is running.** The apple must be refused when no question is open. Game-level
   `interpret` has no step in its context; step-level `interpret` holds only "for travelers who can still act", which
   excludes the one player the apple exists for (out of guesses after a wrong answer). Escape 1.
2. **A poll's choice cards are half-things.** `of: 'glass'` makes them physical, and a shot can aim at one, but the
   surface never says their kind or id, how a rule tells which choice a card is or whether it is the right one, or what
   a destroyed card means to the poll. I guessed `target: 'card'` and declared escape 2 for the consequence.
3. **"A right pick is final" is mine to enforce.** `costs` implies several picks per traveler, but nothing says a
   traveler who picked right is finished. So plain carries a `solved` flag, sets it in `on.right`, and tests it in the
   apple rule. That flag and its three-part guard are the longest and least obvious line in the game, and all of it is
   bookkeeping the poll already has.
4. **`damage` on a thing without health is unasked only "wherever health applies".** In plain (vitality `na`) I must
   write a rule to say "a shot hits the glass"; there is no stock word for it (`Stock` has `hurt`, `heal`, `eliminate`,
   `weigh`, not `strike`). In personalized, where health is on, the same meaning would have arrived unasked. The
   default depends on an unrelated answer.
5. **Timing and privacy of `right` / `wrong` are unstated, and the score leaks.** The game depends on `wrong` being
   raised at the moment of the pick and shown to the picker alone (or the extra guess is meaningless), and on `c.left`
   being the time of the pick. Neither is said. And because `score` is public and effects apply at once, the stage
   scoreboard shows who was right before the reveal. "Fastest correct scores most" is surely common enough to be data.

## (c) Escapes

1. `interface Ctx<S, M> { readonly step: string }` — the id of the running step. Needed so the apple's rule can refuse
   outside the question step. Nothing in the API gives a game-level rule the step, and the step-level `interpret` is
   scoped to travelers who can still act.
2. `interface Rounds<S, M> { broken?: 'out' | 'stays' }` — what a destroyed choice card means to its poll. The game
   needs "it can no longer be picked this round". I wanted it as a `poll` option, or better as stated stock behaviour
   so that I write nothing; a member of `Steps<M>` cannot be widened from outside. A rule cannot do it: it cannot see
   whether `fx.strike` broke the card (the material decides), and no effect removes a choice from a poll.

A bend I declined, for the record: with a second, un-renewed metric (`spare`) the apple could be eaten at any time and
bank a guess that `on.wrong` converts automatically. That needs no escape, but it is a different game — a player who has
just been wrong could not eat the apple and guess again, which is the whole picture of "an extra guess".

## (d) Unclear, surprising, two ways to say one thing, type errors

Unclear or surprising:

- `poll` with `right`: is `right`/`wrong` raised when the pick arrives or when the step ends? Does the picker learn the
  result at once? "Answers stay sealed until a reveal" is said of `ask`, not of `poll`.
- `poll` with `costs`: may a traveler who picked right pick again? May anyone pick the same choice twice?
- What a poll card is as a Thing: its `kind`, `id` and `name`. I assumed kind `'card'`.
- `interpret` on a step: "for travelers who can still act in it". I read "can act" as "can pick" (the same phrase ends
  the step), which is what I want for the pistol and the opposite of what I want for the apple.
- `Meaning.once: 'round'`: once per traveler, or once per Room?
- `reveal` has no stated default length, and "the step also ends when nobody can still act" could end it instantly. I
  wrote `lasts: '6s'` to be safe. Likewise the poll needs `lasts`, or `c.left` is `Infinity` and so is the score.
- `score`: `Num<T>` lets `fx.add` take any number; I rounded so it stays whole. Nothing says it must.
- `fx.refuse()` inside an `interpret` rule: I assume the verb's mechanics are undone too (the apple is not eaten).
- Rounds + vitality (personalized): the table has no row for it. I wrote `eliminate: 'spectate'` because the rounds
  answer is `na` and I assumed "health reaches 0 → eliminate" with eliminate `na` would be a contradiction at load.
  If everyone loses all three hearts, the remaining rounds play to nobody; I do not know whether a `core.resolve`
  `{ when }` would add to the after-the-last-round ranking or replace it, so I left it out.
- In personalized, `refuse.weapon` makes plain's `damage` meaning dead data. A patch can replace or add; it cannot
  remove a key, so the dead meaning stays.
- A metric gets a HUD meter visible to everyone by default. For `solved` that would have shown the Room who got it
  right; I had to notice and write `visible: 'owner'`.

Two ways to say one thing:

- `on` at the Game level and `on` inside a step (I used the Game level: one line less nesting, and the patch is shorter).
- `interpret` at the Game level and inside a step — and they are not equivalent (the step one is filtered by who can act).
- "A custom card look": `pieces.card` options, or `materials.glass` re-mixed, or `look`. I used `pieces.card`, whose
  options are `Record<string, unknown>`, so I copied the two keys from the comment and cannot know what else exists.
- `cues.wrong` as a sound name or as a `Cue`.
- `rounds.count` + `each.draw` versus five fixed entries in `each`.
- Refusing a use: `refuse` (data), `fx.refuse` in a rule, `Action.when`, `Meaning.once`, a `budget` running dry.

Type errors hit: none. The first run reported 0.

## (e) What I would change

- Give the context the running step (`c.step`), or give `Meaning` a `when`/`during: <step id>` so it stays data, and
  let a step-level `interpret` say whether it is for "everyone in the step" or "those who can still act".
- Say what `poll` does: when it raises, who sees it, that a right pick is final, and that a destroyed card is out.
  Let a card be read: `c.target.kind === 'choice'`, and a way to ask whether it is the right one.
- A `poll` option for extra guesses (`guesses: <metric>`), separate from `costs`, which knows a right pick ends it.
  That removes my `solved` flag and half the apple rule.
- Scoring as data on the poll: `score: 'speed'` (or `{ right: 100, perSecondLeft: 10 }`), sealed until the reveal.
  That removes `on.right` altogether, and plain would have one rule function left.
- A stock word `strike`, so `damage: { do: 'strike', target: 'card', once: 'round' }` is pure data — or make "damage
  strikes what has no health" unasked everywhere, not only where health applies.
- A stated default length for `reveal`.
- Typed options for the library pieces (`pieces.card`) and typed names for stock HUD styles, cues and messages.

## (f) Counts

- Rule functions in `plain.ts`: **3** (`damage.do`, `on.right`, `interpret.vitality`). Lines inside them: **3** (each is
  a one-line arrow).
- Lines in `plain.ts` that answer one of the six core things: **0**. The `rounds` spine answers all six.
  (`personalized.ts` has one: the `core` line, for vitality and eliminate.)
- Lines in `personalized.ts` that restate something `plain.ts` already said: **0**.
