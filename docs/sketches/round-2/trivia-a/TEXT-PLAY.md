# Glass Quiz — one round through the text client

The plain game. The agent is Ada, who carries an apple and a pistol from other games. Mum and Leo
play on phones; a TV is the stage. Lines starting `>` are what the agent types; everything else is
what the client prints. The exact wording is guessed — the framework does not exist — but every
line is meant to come from something declared.

```
> door glass-quiz
GLASS QUIZ — Five questions on the big screen. Answer on your phone: the fastest right answer scores most.
  2–8 players · lobby; latecomers watch, then join at the next round · leave any time
  health: does not matter here · eliminated: n/a · ends: ranked by score after 5 rounds
  you carry: apple — consume works here · pistol — shoot works here, at a card
  you could gain: nothing
> enter
Lobby: Mum, Leo, Ada (you). 3 of 2–8. Starting.

ROUND 1 of 5 · guess · 20s
  Which planet has the most moons?
  cards (glass): Jupiter · Saturn · Uranus · Neptune
  you: score 0 · guesses 1 · solved no · carrying apple, pistol
  commands: guess <card> · consume apple · shoot pistol <card> · inventory · leave
> guess jupiter
Wrong.
  guesses 1 → 0
  commands: consume apple · shoot pistol <card> · inventory · leave        (14s left)
> guess saturn
No guesses left.
> consume apple
You eat the apple.
  guesses 0 → 1
  commands: guess <card> · shoot pistol <card> · inventory · leave         (11s left)
> shoot pistol uranus
You fire the pistol at Uranus. The glass shatters.
  cards (glass): Jupiter · Saturn · Neptune
> guess saturn
Right!
  score 0 → 8 · solved yes · guesses 1 → 0
  commands: shoot pistol <card> · inventory · leave                        (8s left)

ROUND 1 of 5 · reveal · 5s
  The answer: Saturn.
  Jupiter: Ada, Leo · Saturn: Mum, Ada · Uranus: (shattered) · Neptune: —
  scores: Mum 17 · Ada 8 · Leo 0

ROUND 2 of 5 · guess · 20s
  How many legs does a spider have?
  ...
```

Outside the guess step the one hand-written line shows up:

```
> consume apple
Save it for a question you have not cracked yet.
```

## What the framework generated from the declarations

- The door card: name, blurb, seat range, the six core answers (all from the `rounds` spine), and
  which carried items work here (from the two keys of `interpret`, plus `target: 'card'`).
- The lobby, the round header (`ROUND 1 of 5`, step id, clock), the round counter and the late-join rule.
- The question and the four card names, from `rounds.each`.
- The `guess <card>` command, from the step's key and the poll's choices.
- `consume apple` and `shoot pistol <card>`: verbs from the shared item definitions, the card targets
  from `target: 'card'`.
- "Wrong." / "Right!": the text lines of the stock `wrong` and `right` cues.
- "No guesses left.": the stock refusal, built from the name of the `costs` metric.
- One line per applied effect: `guesses 1 → 0`, `score 0 → 8`, `solved yes`, "The glass shatters."
  (the material's reaction to `fx.strike`).
- The status line (`score`, `guesses`, `solved`, inventory): one HUD module per metric, as text.
- The reveal block, the running scores, and at the end the results and rematch screens.

## What the game had to supply by hand

- The five questions, their choices and the index of the right one. Nothing else was written for text.
- One sentence: the apple's refusal outside an open question. It is ordinary game wording, not a
  text-client accommodation.

## Where the text play still falls short

- **The clock punishes an agent.** Score is the seconds left when the right answer arrives, and the
  Room never pauses. An agent that needs several seconds per turn is structurally behind a thumb on
  a phone. Nothing in the surface lets a Game say "judge a text player's speed differently", and I
  would not want to write that per game.
- **The door cannot say what the apple or the pistol do here.** Both meanings are rules (functions),
  so the door can print "works here" but not "one extra guess" or "shatters a card". A meaning has
  no place for a sentence.
- **`consume apple` is listed when it will be refused.** The guard (`c.step === 'guess' && !solved`)
  lives in code, so "the commands possible right now" cannot know. In the lobby and the reveal the
  agent is offered a command that always fails.
- **The command verb is the step's key.** I renamed the poll step from `question` to `guess` only so
  the text command would read `guess saturn` rather than `question saturn`. The one key is also the
  label on the TV, where a noun reads better.
- **I do not know whether a shattered card leaves the choices.** The transcript shows it gone from
  the list and marked in the reveal; the declaration file says only that glass shatters.
- **Private or public?** "Wrong." must reach only the picker (the TV must not announce it while
  others are thinking), and "You fire the pistol at Uranus" should reach everyone. Nothing I wrote
  says which lines go where; I am trusting the poll step and the cue defaults.
- **No "time left" on demand.** The remaining seconds matter on every line, and the transcript
  invents a `(14s left)` suffix; the surface does not say the text view carries the clock between prints.
