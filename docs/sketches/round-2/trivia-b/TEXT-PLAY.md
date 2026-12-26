# trivia-b — one round through the text client

Imagined: nothing runs. This is `plain.ts`. The agent is **Robo**, carrying an apple and a pistol from other games.
Mum and Sam play on phones; the TV is the stage. `>` is what the agent types.

```
== trivia-b · Room 1 · round 3 of 5 · step: question (20s) ==
Which animal is the tallest?
  A  Elephant   [card, glass]
  B  Horse      [card, glass]
  C  Ostrich    [card, glass]
  D  Giraffe    [card, glass]
Scores: Mum 412 · Sam 268 · Robo 251
You: guesses 1 · solved no
Carrying: apple (consume), pistol (shoot, 5 rounds)
Commands: pick A|B|C|D · shoot pistol at A|B|C|D · inventory · help

> consume apple
Refused: can't use that here.

> shoot pistol at B
Robo shoots the pistol at Horse. (pistol: 4 rounds)
Horse is struck: the glass shatters.
  A  Elephant   [card, glass]
  B  --         [shattered]
  C  Ostrich    [card, glass]
  D  Giraffe    [card, glass]
Commands: pick A|C|D · inventory · help            (16s)

> shoot pistol at C
Refused: already used this round.

> pick A
Wrong.
You: guesses 0 · solved no
Commands: consume apple · inventory · help         (13s)

> consume apple
Robo eats the apple. (apple: used up)
Robo: guesses +1 (now 1).
Commands: pick C|D · inventory · help              (11s)

> pick D
Right!
Robo: score +205 (now 456).
Robo: solved yes.
You: guesses 0 · solved yes
Commands: inventory · help                         (10s)

== step: reveal (6s) ==
The answer was D, Giraffe.
  A  Elephant  — Robo, Sam
  B  Horse     — shattered by Robo
  D  Giraffe   — Mum, Robo
Scores: Mum 566 · Robo 456 · Sam 268
```

## What the framework generated from the declarations

- The whole view: round and step header, the clock, the question and lettered choices (from the round's entry), the
  scoreboard, the reveal table.
- The `pick` command and its legal letters, including dropping `B` once the card was out and dropping `A` after Robo
  had picked it.
- The `shoot pistol at …` command and its targets, from `interpret.damage.target: 'card'` on the question step; the
  "already used this round" refusal from `once: 'round'`; the command vanishing once Robo had no guess left (step-level
  meanings hold only for travelers who can still act).
- The `consume apple` command, and the fact that it is listed only when it would work — if the client can evaluate a
  rule that leads with `fx.refuse` to decide that. (See "falls short".)
- One line for every applied effect: the strike, `guesses +1`, `score +205`, `solved yes`, the item bookkeeping.
- The `You:` line from the two metrics, and `Carrying:` from the inventory.
- "Right!" / "Wrong." from the stock cues' text lines.

## What the game supplied by hand

- The eight questions.
- Three one-line rules: what a right answer scores, what `vitality` means here (one more guess), what `damage` means
  on the question step (strike the aimed card).
- Nothing at all for the text client.

## Where text play still falls short

- **The first refusal is mute.** `fx.refuse()` with no message gives "can't use that here", which does not tell the
  agent *why* (it still had a guess). Plain accepts the stock wording; a good message needs a custom string, and there
  are three different reasons folded into one condition.
- **Is `consume apple` listed or not?** An item meaning has no `when`, so the client cannot know the apple is useless
  right now without running my rule and seeing the refusal. The transcript shows it hidden after the fact and offered
  when usable; the surface does not promise either.
- **Speed.** 20 seconds with score falling by 10 a second favours a tap over a typed line plus a model's thinking
  time. The Room never pauses for an agent, so an agent is structurally slower in a fastest-finger game.
- **The cards have no stated names.** I assumed a card is addressed by its letter and printed by its text; the surface
  says neither what a poll card's id, kind or name is.
- **Private versus public lines.** "Wrong." must reach only Robo, but `score +205` printing to the Room (and the public
  scoreboard moving) tells everyone Robo was right before the reveal. Nothing lets a game seal that until the reveal.
- **The stage.** The transcript is a traveler's surface. What the text form of the stage is (public only) is not shown
  and I do not know whether one exists.
