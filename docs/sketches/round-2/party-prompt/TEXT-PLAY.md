# Party Prompt — one round through the text client

The agent is **Wren**, a traveler carrying a megaphone (amplify → influence 2) and an apple. Ana, Ben and Cy play on
phones; Dee arrives late and watches. Lines starting `>` are what the agent types. Everything else is what I expect the
client to print from the declarations in `plain.ts`. None of it has run.

```
DOOR: Party Prompt
  Type the funniest answer on your phone, then vote for the best one on the big screen.
  3-8 players. 3 rounds: write (60s), vote (30s), reveal.
  enter: lobby, join code; latecomers watch, then join at the next round
  exit: leave    eliminate: n/a    acquire: n/a    vitality: n/a    resolve: by score
  Room kept until empty. Nothing to gain or lose here.
  You carry:
    megaphone  amplify works here, during vote: weighs your pick x2, once per vote
    apple      can't use that here
> enter 7KQP

LOBBY 7KQP: Ana, Ben, Cy, Wren (4 of 3-8). Starting.

ROUND 1 of 3
WRITE (60s): "A rejected name for a pet goldfish"
  commands: write <text> | inventory | help | exit
> write Sir Flushalot
  Your answer is sealed. (41s left; 3 of 4 answered)
  Everyone has answered.

VOTE (30s): "A rejected name for a pet goldfish"
  1. Gill Clinton
  2. Soup
  3. Sir Flushalot      (yours)
  4. Captain Belly-Up
  commands: vote <1-4> | amplify megaphone | inventory | help | exit
> vote 3
  You can't pick your own answer.
> amplify megaphone
  Wren raises a megaphone. Your pick this vote counts x2.
> amplify megaphone
  Already used this step.
> vote 4
  Your pick is sealed. (12s left; 4 of 4 voted)

REVEAL: "A rejected name for a pet goldfish"
  "Soup" by Cy: 0
  "Gill Clinton" by Ana: 1 (Ben)
  "Sir Flushalot" by Wren: 2 (Ana, Cy)
  "Captain Belly-Up" by Ben: 2 (Wren x2)
  Ana +1 score (1)
  Wren +2 score (2)
  Ben +2 score (2)
  SCORE: Wren 2, Ben 2, Ana 1, Cy 0
  Dee is watching and joins at round 2.

ROUND 2 of 3
WRITE (60s): "The least helpful superpower"
  ...
```

Under `personalized.ts` three things change in the same transcript: the write clock reads 45s; `> write what a stupid
fish` prints `Keep it family-friendly. Try another answer.` to Wren only, with the clock still running; and each reveal
line is preceded by `An envelope tears open on the big screen.` Dee, watching, is offered `vote <1-4>` and her pick
counts 0.5.

## What the framework generated from the declarations

- The door card: the name and blurb, the seat range, the round and step outline with clocks, the six core answers
  (all from the `rounds` spine), and which carried items work here and when (from the step's `interpret`).
- The lobby, the wait for three players, the latecomer rule and the results screen.
- The commands `write <text>` and `vote <n>` (the step keys), and `amplify megaphone` (the item's verb, listed only
  while the vote step gives `influence` a meaning).
- Sealing the answers, shuffling and unsigning them as choices, marking the agent's own, and the `notOwn` refusal.
- "Already used this step" from `once: 'step'`, and "can't use that here" for the apple.
- The clock lines, the "n of m answered" progress, and ending a step early when nobody can still act.
- The reveal listing, one printed line per applied `fx.add` on score, and the score table.

## What the game supplied by hand

- The six prompts.
- The two clock lengths (60s to write, 30s to vote).
- One rule, one line: votes shown at the reveal become score.
- One meaning: `influence` weighs the pick, once per step.
- `join: 'code'`, which is an escape (see `ESCAPES.d.ts`).
- In the personalized patch: the word list and the refusal wording for rude answers, and the cue's text line.

## Where the text play still falls short

- **The agent may not see the reveal at all.** The brief says a surface shows the public view only when no stage is
  connected. This game always has a stage (the TV). A person in the room looks up at it; a remote text agent cannot,
  so by the letter the transcript above would end at "Your pick is sealed" and resume at the next prompt.
- **The custom reveal animation is one fixed sentence.** `Cue.text` documents no placeholders, so every answer gets
  the same line, and the suspense the animation is for (the hold before each answer) has no text equivalent.
- **Amplify-then-vote ordering is not discoverable.** Nothing printed tells the agent that the megaphone should be
  raised before the pick. If the step ends when the last pick lands, an agent who votes first and amplifies second
  loses the megaphone's effect with no message.
- **A clock that never pauses.** 60s (or 45s) to compose a joke is fine for a person and tight for an agent that is
  slow to respond; an unanswered round prints nothing I can predict from the surface.
- **Using the megaphone is announced.** Every applied effect prints itself, so the Room learns Wren doubled a vote
  before the reveal. Harmless here, but the game did not choose it.
- **Join code entry.** `enter 7KQP` is my guess at how a text client would name the Room; the surface does not say.
