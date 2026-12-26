# Text play — party-prompt ("Punchline")

An agent, `robo`, plays round 1 of the **plain** game through the text client. Lines starting
with `>` are what the agent types. Everything else is printed by the client. Three players
(mara, dev, robo) and two audience members (ana, kit).

```
PUNCHLINE — lobby                                   join code: K7QF
Players 3 of 3-8: mara (host), dev, robo (you)      Audience: ana, kit
Not used here: health, elimination, picking up items.
You carry:
  megaphone   amplify: influence x2    here: multiplies your vote weight, during "vote"
  apple       consume: vitality +20    here: no use
Waiting for mara to start.
Commands: inventory, look, leave

-- mara started the game --

ROUND 1 of 3 — answer                               60s
"A terrible name for a boat:"
Only you can see your answer until the reveal.
Commands: answer <text>, use <item>, inventory, look, leave

> use megaphone
Can't use that here. (megaphone has a use during "vote".)

> answer Sir Sinks-a-Lot
Sealed. You can replace it until the timer ends (41s left).
In: mara, robo. Waiting on: dev.

-- everyone has answered --

ROUND 1 of 3 — vote                                 60s
"A terrible name for a boat:"
  1. The Unsinkable II
  2. Boaty McDebtface
(Your own answer is not on your ballot.)
Your vote weight: 1
Commands: vote <1-2>, use <item>, inventory, look, leave

> use megaphone
megaphone: amplify. Your vote weight is now 2, for this vote.

> vote 2
Voted for 2 with weight 2. You can change it until the timer ends (48s left).
In: robo, dev, ana. Waiting on: mara, kit.

-- voting closed --

ROUND 1 of 3 — reveal
  "Boaty McDebtface"     by dev     votes: robo x2, ana       +300
  "Sir Sinks-a-Lot"      by robo    votes: mara, dev          +200
  "The Unsinkable II"    by mara    votes: kit                +100
Score: dev 300, robo 200 (you), mara 100

ROUND 2 of 3 — answer                               60s
...
```

Under **personalized** the same round differs in three printed places: the answer timer reads
`45s`; a rude answer gets `Not accepted: Keep it friendly. Try another answer.` and the player
stays in the answer step; and the reveal reads `votes: robo x2, ana x0.5  +250` and
`votes: kit x0.5  +50`. The custom reveal cue prints nothing extra — see the last list.

## What the framework could have generated from the declarations

- The lobby screen: title, join code, seat count against `seats`, who is host, the audience list
  (from `enter`).
- "Not used here: health, elimination, picking up items" — straight from the three `na`s.
- The inventory listing, including what each item does *here*: `megaphone … multiplies your vote
  weight, during "vote"` comes from the item's affordance joined with
  `interpret: { influence: vote.weight }`; `apple … no use` comes from there being no
  interpretation of vitality.
- Step headers (`ROUND 1 of 3 — answer`, the timer) from `rounds(3, …)`, the step ids and the
  step timers.
- The commands. `answer <text>` and `vote <1-2>` are the step ids used as verbs, with argument
  shapes from the step kinds (`ask<string>` takes text; `poll` takes a choice number).
  `use <item>`, `inventory`, `look`, `leave` are universal.
- "Only you can see your answer until the reveal" and "Your own answer is not on your ballot" —
  from the sealing contract of `ask` and from `notOwn`.
- Waiting lists ("In / Waiting on") from the step knowing who it asked.
- "Can't use that here", and the hint about when it would work, from the conferral target not
  existing outside the vote step.
- The reveal table and the score line, from `reveal(vote)` and the `score` metric.
- The final ranking, from `resolve: rankBy("score")`.

## What the game had to supply by hand

- The title, and the prompt texts.
- The step ids `answer`, `vote`, `reveal`. They were chosen as code names, and they became the
  player-facing verbs and headers by accident. A game with a step called `phase2` would get a
  command called `phase2`.
- Personalized only: the rejection sentence returned by the `accept` hook.
- Nothing else. That is the honest answer for this game, and it is suspicious: the text view is
  free only because the game is made entirely of framework step pieces. The two places where the
  game supplies real code (`score`, `accept`) are opaque to the text client. It cannot tell a
  player "each vote is worth 100 points" before the reveal, because that fact lives inside a
  function. If the scoring rule mattered to strategy, the game would have to write that sentence.
- The custom reveal animation has no text form at all. The cue is keyframes and a sound; the
  text client can only print the default reveal table. A cue would need an optional one-line
  text description for an agent to "see" it.
