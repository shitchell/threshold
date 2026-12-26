# Party Prompt — notes

## Spine

**`rounds`.** It was obvious. The brief's sentence "ready-made steps ask everyone privately, poll, and reveal" and the
`rounds` row of the spine table ("lobby; latecomers watch, then join at the next round … by-score") restate the
assignment almost word for word, and `ask` / `poll` / `reveal` are the three phases of the game. I did not seriously
consider another spine. The one thing I checked was whether the shared screen needed a `world` (`cards`) or a
`views.stage` beside the rounds; the comment on `Rounds` ("Public state shows on the stage; each traveler answers on
their own surface") settled that it does not.

## (a) Check script lines

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/party-prompt","tsc_errors":0,"plain_lines":23,"personalized_lines":15,"escapes":1}

Run I finished on (identical; no code changed between them):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/party-prompt","tsc_errors":0,"plain_lines":23,"personalized_lines":15,"escapes":1}

Of the 23 plain lines, 6 are prompts and 2 are the brackets around them.

## (b) Five biggest sources of boilerplate or friction

1. **Step clocks have no default, and the reveal's pace is unstated.** "Against a timer" forced `lasts: '60s'` and I
   added `lasts: '30s'` to the vote so one idle phone cannot stall the Room. For `reveal`, the only stated ending is
   "the step also ends when nobody can still act", which by the letter is instantly. I wrote nothing and assumed the
   step paces itself.
2. **Votes becoming points is a hand-written rule.** It is the only rule in the game, and every ask/poll/reveal game
   will write the same line. There is also a trap: `pick` carries the same number earlier, but scoring there moves the
   public score before the reveal and gives the result away.
3. **`influence` does not weigh a poll unasked.** Rule 2 says a carried item works wherever what it confers can
   apply, but only `damage` and `vitality` have unasked meanings. I also could not tell whether `'weigh'` sets the
   pick's weight or multiplies it, so I added `once: 'step'` to be sure a megaphone doubles and never quadruples.
4. **A patch reaches a step by spelling its path.** Three scalar changes cost two lines of pure nesting
   (`rounds: {`, `steps: {`) and two restated step ids. Step ids are plain strings everywhere, so nothing ties the
   patch to the base: `accept` on the poll step, a patch for a step that does not exist, and a mistyped
   `choices: 'wirte'` all type-check.
5. **How people get into the Room is not on the surface.** The join code needed an escape, and "an audience" can only
   be inferred: latecomers watch, and presumably a ninth person watches too, but only the single-number form of
   `players` says "the rest watch".

## (c) Escapes

One.

- `GameDef.join?: 'code' | 'open'` — the assignment asks for a lobby with a join code. `core.enter: 'lobby'` says only
  "wait for the `players` minimum". Nothing says how a phone finds the Room the TV is showing, that a Room has a
  code, or that the stage prints it. I wanted `room.join`; `room` is an inline object type and cannot be merged into,
  so it became a top-level key. If the stock lobby always shows a code, this is a documentation gap and not a
  missing feature, and plain loses a line.

Things I considered escaping and did not, because the surface has a word that is close enough to be honest:

- The custom reveal animation: `cues.shown` with a named `visual`. See (d) for what that leaves unsaid.
- The rude-answer hook: `ask.accept` is exactly that hook.
- Audience votes at half weight: `poll.audience: 0.5` is exactly that.

## (d) Unclear, surprising, two ways to say one thing, type errors

**Type errors hit: none.** The first run reported 0. That says less than it seems to: the mistakes I was most likely
to make (a wrong step id in `choices`, a patch aimed at the wrong step kind) are ones the checker cannot see.

Unclear or surprising:

- `'weigh'`: does it set the weight to the amount or multiply by it? Must the item be used before the pick, or does
  it re-weigh a pick already sealed? Does a watcher's 0.5 become 1 with a megaphone?
- `audience: 0.5` makes weights fractional, and the `shown` amount goes into `score`. Nothing says whether `score`
  holds 2.5 or how the results screen prints it.
- With `audience` above 0, do watchers count towards "the step also ends when nobody can still act"? If so a silent
  audience holds every vote to its full clock; if not, late audience votes are cut off.
- `cues.shown`: does the cue replace the reveal step's own drawing of an answer, or play over it? Does the reveal
  wait `lasts` before the next answer? What may `Cue.text` interpolate? `fx.say` documents `{who}` and `{target}`;
  `Cue` documents nothing.
- Where a custom visual is authored. The header says files are "found by folder" and "nothing here lists a file",
  yet `Cue.visual` is a name. I cannot tell whether I should write `cues: { shown: { visual: 'envelope-rip' } }` or
  write nothing and drop a file named `shown` in a folder. Nor what such a file is, or what it is given to animate
  (the answer text, the author, the vote count).
- `accept` rejects "with that message, to its author only". I assumed the author may try again while the clock runs.
- A player who never answers, a round with fewer than two answers, and `notOwn` leaving someone with nothing to
  pick: all left to stock behaviour I could not read anywhere.
- `players: [3, 8]`: whether a ninth arrival watches or is turned away.
- Whether a text client sees the stage's public view when a stage is connected (see `TEXT-PLAY.md`).
- "Every applied effect prints itself" suggests a megaphone use is announced to the Room. Fine for this game, but
  an item used in a secret vote being public is not something I chose.

Two ways to say one thing:

- The prompt pool: `rounds.each: { draw }` or `ask.question: { draw }`. Only the first carries the prompt on to the
  poll and the reveal, which the second does not warn about.
- The round count: `count`, or the length of `each`.
- Scoring: answer `pick` or answer `shown`; and either one in the step's `on` or in the Game's `on`.
- The megaphone's meaning: the step's `interpret` or the Game's `interpret`.
- A cue: by folder, or by name in `cues`.
- An audience: `players` as one number, `core.enter: 'watch'`, or the latecomer rule.

Decisions that were mine (Claude's), with my reasoning:

- Score on `shown`, not `pick`, so the public score does not move before the reveal.
- A 30s vote clock that the assignment did not ask for, because a party game with no vote clock stalls on one idle
  phone, and with an audience voting it may stall on a stranger.
- `once: 'step'` on the megaphone, because "double their vote" must not compound and the stock word does not say.
- No `items.lend`: the assignment says a player who *carries* a megaphone, so nobody is handed one.
- Meaning placed on the vote step, so outside the vote the megaphone gets the stock "can't use that here".

## (e) What I would change

- Give `ask` and `poll` a default clock, and state how `reveal` paces itself. Plain loses two literals.
- Make "the weight an answer got becomes its author's score" the stock behaviour of a poll with no `right` followed
  by a reveal (or one word: `reveal: { kind: 'reveal', scores: true }`). With that, this game has no code at all.
- Let `influence` weigh any poll unasked, as rule 2 promises, and state that weighing sets (or multiplies) and
  whether it stacks. With the two changes above, plain is a manifest, a prompt list and three step kinds.
- Say how a surface joins a Room: a code, a link, the door. One word under `room`.
- Type the step ids: `choices` should accept only the key of an earlier `ask`, and a patch for `steps.write` should
  be checked against the kind `write` has in the base.
- A data form beside `accept` (`ban: string[]`, or the Realm's own shared list). A family will want one rude-word
  list for every game, and `accept` is a pure synchronous function of the text alone, so it can reach neither a
  shared list nor the author.
- Options on `reveal`: the order answers are shown in, the hold per answer, and named beats (answer, voters, author)
  that cues can attach to. Today `shown` is the only beat, so a "custom reveal animation" is one visual per answer.
- Document `Cue.text` placeholders.

## (f) Counts

- Rule functions in `plain.ts`: **1** (`shown`). Lines inside it: **1** (it is an inline expression on the reveal
  step's line).
- Lines in `plain.ts` that answer one of the six core things: **0** through `core`; the spine answers all six.
  `join: 'code'` (the escape) is arguably part of *entering*, which would make it **1**.
- Lines in `personalized.ts` that restate something `plain.ts` already said: **2** pure path lines (`rounds: {` and
  `steps: {`). The step ids `write` and `vote` are also restated, on lines that otherwise carry new content. No value
  is restated.
- For completeness: `personalized.ts` has one function that is not a rule (`accept`, 1 line) and a 1-line word list.
