# Text play — Family Trivia

An agent ("Robo") plays round 1 of the **plain** game through the text client. Robo carries an
apple and a pistol from other games. Lines starting with `>` are what the agent types; everything
else is printed by the client. Nothing here was run; this is what I expect the client to print.

```
== Family Trivia · Room "sofa" ==
Lobby: Mum (host), Dad, Pip, Robo (you). 4 joined, 2 needed.
You carry: apple [consume: vitality +20], pistol [shoot: damage 30]
Commands: inventory · leave · help
-- Mum started the game --

-- Round 1 of 5 · ask · 20s left --
Scene:
  sign: "Which planet is closest to the sun?"
  card 0 (glass): "Venus"
  card 1 (glass): "Mercury"
  card 2 (glass): "Mars"
  card 3 (glass): "Earth"
You: score 0 · guesses 1 · solved no
Scores: Mum 0 · Dad 0 · Pip 0 · Robo 0
Commands: answer <0-3> · use apple · use pistol on <target> · inventory · leave · help

> use apple
You consume the apple. guesses 1 -> 2. (apple is gone)
[18s left]

> answer 0
Wrong. guesses 2 -> 1.
[16s left]

> use pistol on card 0
Bang. card 0 (glass) shatters.
Scene change: card 0 (glass, shattered): unreadable
[15s left]

Scores: Mum 15 · Dad 0 · Pip 0 · Robo 0

> answer 1
Right! score 0 -> 14. guesses 1 -> 0. solved yes.
[13s left]

> answer 2
Refused: no guesses left.

-- Round 1 of 5 · reveal · 5s left --
Scene change: card 1 (glass, glow): "Mercury"
Scores: Mum 15 · Robo 14 · Dad 0 · Pip 0
Commands: inventory · leave · help

> use pistol on card 1
Bang. card 1 (glass, glow) shatters.

-- Round 2 of 5 · ask · 20s left --
...
```

Where the **personalized** game prints something different:

```
You: score 0 · guesses 1 · solved no · health 3 of 3 hearts

> answer 0
Wrong. (sad-trombone) guesses 2 -> 1. health 3 -> 2 of 3 hearts.

> use pistol on card 0
Refused: The quizmaster covers the cards: "Wits only. Holster it."
```

## What the framework could have generated from the declarations

- The lobby block, the "started" line and the final ranking — from `enter: lobby(...)` and `resolve: byScore`.
- The round/phase header and countdown — from `rounds.count`, the phase names and `lasts`.
- The scene listing — from `scene`: piece kind, material, `text`, and the `glow` / `shattered` condition words.
- The `answer <0-3>` command and its range — from the four pieces carrying `pick: ['answer', i]`.
- Which commands are listed in which phase — because handlers and interpretations are nested under a phase (`answer` and `use apple` vanish in `reveal`).
- `use apple` and `use pistol on <target>` — from the traveler's inventory and the items' own affordances, not from the game.
- "You consume the apple. guesses 1 -> 2." — from the item's verb plus the applied `grant` effect on a named metric.
- "Right!" / "Wrong." — the text lines of the shared `right` and `wrong` cues.
- "score 0 -> 14", "guesses 1 -> 0", "solved yes" — every applied effect on a named metric prints as a before -> after line to whoever may see that metric.
- "Refused: no guesses left." — from `spend` failing on a `budget` named `guesses`.
- "Bang. card 0 (glass) shatters." — the text lines of the shared `shot` and `break` cues.
- The "You:" status line and the "Scores:" line — the text form of the own-metrics and scoreboard HUD modules.
- The hearts line in the personalized game — from `vitality: { ceiling: 3 }` and `hud: { health: 'hearts' }`.

## What the game had to supply by hand

- The question and answer texts (the `QUESTIONS` data). This is the only content.
- The weapon refusal sentence in the personalized game.
- Nothing else is text-specific, and I wrote no text-only code. That is the good news.

What the game did *not* supply and the text view is poorer for it:

- **Meaning of `glow`.** The client can only print the word "glow"; it does not know that glow means "this was the right answer". A `reveal` line such as "The answer was Mercury" would need a label from the game (`glow` -> `mark: 'correct'`, or a `say(...)` effect).
- **Commands that are listed but will be refused.** `answer` stays in the command list after Robo has solved the question, because the "no guesses left" guard lives in a failing effect, not in a declaration the client can read ahead of time.
- **Speed.** Score is the seconds left on the clock, so a text agent's latency is part of its score. The client has to be a live stream ("[16s left]"), not request/response, and the transcript format has to interleave other players' score changes mid-prompt.
- **The custom sound.** A replaced cue sound has no text form, so I printed its name in brackets. A game-made cue would need its text line written by hand.
