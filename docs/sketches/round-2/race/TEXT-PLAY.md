# Kart Race — one race through the text client

The agent is the traveler **Scout**, carrying a pistol and an apple. It arrives while a race is on, watches it end
(in a dead heat), then races the next one. `>` is what the agent types; everything else is printed by the client.

```
KART RACE — Laps of one track, through every gate in order. The order you cross the line in is the ranking.
  2–8 players · real-time, never pauses · a race is on: 3 racing (Ada, Bo, Cy), lap 3 of 3
  enter     lobby; latecomers watch, then join at the next round
  exit      leave with what you carry
  eliminate out until the next round
  acquire   into your inventory
  vitality  health does not matter here
  resolve   by score, after 1 round
  you carry pistol — shoot works here (damage) · apple — can't use that here
  you could gain: nothing · you could lose: pistol rounds
> enter

You are watching. You join at the next round.
  course: line → gate 1 → gate 2 → gate 3 → line, 3 laps
  1st Ada  lap 3, past gate 3      2nd Bo  lap 3, past gate 3      3rd Cy  lap 2, past gate 1
Ada finishes. Ada: score 3.
Bo finishes. Bo: score 3.
Cy finishes. Cy: score 1.
RESULT — by score: 1st Ada and Bo (3) · 3rd Cy (1)
  rematch? (yes / leave)
> yes

RACE — round 1 of 1. 4 racing: Ada, Bo, Cy, Scout. You are on the grid, 4th, facing east.
  ahead: the line 1 cell · boost 5 cells, left lane · oil 14 cells, left lane · boost 14 cells, right lane · gate 1 past the corner
  lap 0 of 3 · place 4th · score 0 · inventory: pistol (6 rounds), apple
  commands: pedal on|off · steer left|right|straight · go to <gate 1|the line|boost|oil> · aim <Ada|Bo|Cy> · shoot · eat apple · look · leave
> go to boost
You drive for the boost (left lane). You cross the line.
You touch boost. Scout: boost ×1.5 for 2s.
  place 3rd · ahead: Bo 2 cells · oil 6 cells, same lane
> steer right
> go to gate 1
You drive for gate 1. Bo touches oil. Bo: spin for 2s. You pass Bo. place 2nd.
You pass gate 1.
> eat apple
You can't use that here.
> aim Ada
Aiming at Ada, 4 cells ahead.
> shoot
You shoot the pistol (5 rounds left). Ada: spin for 2s.
You pass Ada. place 1st.
> go to gate 2
You pass gate 2. … You pass gate 3. You cross the line. lap 1 of 3.
  [two laps later]
You cross the line. lap 3 of 3. Scout finishes. Scout: score 4.
Ada finishes. Ada: score 3.
Bo finishes. Bo: score 2.
Cy finishes. Cy: score 1.
RESULT — by score: 1st Scout (4) · 2nd Ada (3) · 3rd Bo (2) · 4th Cy (1)
  rematch? (yes / leave)
```

## What the framework generated from the declarations

- The door card: name, blurb, `players`, the six answers (rounds' enter / eliminate / resolve, the world's exit and
  acquire, my `vitality: 'na'`), and which carried items work — the pistol because `interpret.damage` exists, the apple
  not, because nothing gives `vitality` a meaning.
- "You are watching. You join at the next round." and the seat at the rematch — the rounds spine.
- The view: what lies ahead by name and distance, from the `map` and `legend`; the course line, the lap counter and
  `place` from the escaped `course`; `score` and the inventory from the HUD modules.
- The command list: pedal and steering (the world kind's controls), `go to` and `aim` (the world kind's text verbs),
  `shoot` and `eat` (the carried items' verbs), `look`, `leave`.
- One line per applied effect: "boost ×1.5 for 2s", "spin for 2s", "score 3", the round spent by the pistol.
- "You can't use that here." for the apple — the stock message.
- The result and the rematch prompt.

## What the game supplied by hand

- Nothing written for the text client. Every word above that is not stock comes from `name`, `blurb`, the two `zone`
  names (`boost`, `oil`) and the course's gate characters.

## Where the text play still falls short

- The race is real-time and never pauses, so the driving is done by `go to` — the world kind's autopilot — and not by
  the agent. Choosing a lane or dodging oil takes a `steer` sent in time; an agent that takes two seconds to answer
  has already hit it. The transcript flatters the agent.
- "Ada finishes. Ada: score 3." is the dead heat, but it prints as two equal scores, not as "dead heat" or "1st"; the
  place a kart finished in is only readable from the result line.
- The two boost pads share one name, so `go to boost` has to guess (it took the nearer one); a lane is told apart
  only by the "left lane / right lane" words the world kind adds.
- Nothing says how much of the track the view covers. A human sees the whole map; the text view above shows only what
  is ahead, and I made that up.
- A watcher gets positions only as event lines; there is no "watch <name>" to follow one kart.
- The door card says "resolve by score, after 1 round" — true, and no help: it should say "the order you finish in".
