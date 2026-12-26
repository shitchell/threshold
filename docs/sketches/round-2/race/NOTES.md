# Kart Race — notes

## (a) Check script

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/race","tsc_errors":0,"plain_lines":37,"personalized_lines":10,"escapes":5}

Run I finished on: the same line. The first run had no type errors and I changed no code after it.

## Spine

**A world (kind `top-down`, which I had to declare) plus `rounds` with one round of one bare step.**

- The world half was obvious: karts are bodies in a space, ticked. Which *kind* was not there to choose — none is
  seen from above or driven.
- The rounds half was not obvious, and I am not sure it is right. I took it for one sentence in the brief
  ("latecomers to a rounds game watch and join at the next round") and the matching cell in the spine table: it is
  the only place the surface says what happens to someone who arrives after the start. A race is then a round, the
  step's `until` ends it, and rounds resolves by score.
- I seriously considered world only: `core: { enter: 'lobby', resolve: { when: { everyone: … } } }`. It is the same
  length and drops the `rounds: { count: 1, steps: { race: { … } } }` wrapper. I left it because nothing says what a
  world-only Game does with an arrival after the lobby has started.
- I also considered `rounds` with several races (a cup). That fits the surface best — "join at the next round" would
  be literally true — but it changes the game: the ranking would be a points total, not the order of one finish. So
  `count: 1`, and "the next race" is the rematch. Whether a watcher is given a seat at the rematch is not stated
  anywhere; I assumed yes.

## What I decided for the three required cases

- **Two karts on the line in one tick.** A dead heat: they share the place, and the next kart home takes the place
  after both (1st, 1st, 3rd). `room.judge: 'tick-start'` makes both `finish` rules read the same field, so both count
  the same number of karts still racing and get the same score. Under the default (`arrival`) one of them would win
  on an order nobody could see.
- **A player joining mid-race.** Nothing written: the rounds spine makes them watch. `c.world.travelers` leaves
  watchers out, so they do not change anyone's score.
- **A pistol used on another kart.** Health does not matter in a race (`vitality: 'na'`), so `damage` gets its own
  meaning: the kart that was hit spins out, one second for every 15 points — a pistol's 30 is two seconds, the same
  as an oil slick. A miss or a wall is harmless (`fx.spin` on a thing with no body is "not applicable"). The pistol
  round is really spent, as the verb says.

## (b) Five biggest sources of boilerplate or friction

1. **No world kind fits, and an escaped kind has no row in the spine table.** A declaration can add
   `Worlds['top-down']`, but not its six answers, its controls or the actions it raises; all of that sits in a
   comment in `ESCAPES.d.ts`. I could not tell from the types whether `core: { vitality: 'na' }` was needed.
2. **No effect reaches a body's motion.** Boost and spin are the whole of the game's feel and both are escapes
   (`fx.boost`, `fx.spin`). And each still needs a one-line `interpret` rule to carry a number from the map to the
   effect — three of the four rules in `plain.ts` are that.
3. **"The finishing order is the ranking" has no direct form.** `Outcome.ranks` is a flat `Thing[]`, so it cannot
   hold a dead heat, and a rounds Game resolves by score anyway. I encode the place as a score (karts still racing
   when you cross). It ranks correctly, but the HUD and the text client then say "score 3" where a racer wants "1st".
4. **One race as "rounds".** `rounds: { count: 1, steps: { race: { until: { everyone: { metric: 'score', atLeast: 1 } } } } }`
   is five levels of nesting to say "the race ends when everyone is home", and I wrote it only to get the latecomer
   answer.
5. **A thing in a map legend has no name and no stated body.** Its id and kind are its map character (`'>'`, `'o'`).
   I used `zone: 'boost'` to give it a name and, I hope, make it a flat patch instead of a solid block; the surface
   says neither.

## (c) Escapes — five

| Escape | Why |
|---|---|
| `Worlds['top-down']` | No world kind is seen from above with steered, throttled bodies. |
| `Course` (`gates`, `line`, `laps`) | Only the world can know a route. With it: the grid, the lap counter, `lap` and `finish`. |
| `Basics.place` | The live standing, for "the last-placed kart gets a stronger boost". Needs the course. |
| `Fx.boost` | A rule cannot make a body faster. |
| `Fx.spin` | A rule cannot take a body's steering away. |

`Course` is the one I argued with myself about. Without it, checkpoints *can* be written with what exists:

```ts
metrics: { lap: int(), gate: int() },
legend: { '1': { zone: 'gate', confers: { gate: 1 } }, /* 2, 3 */ '=': { zone: 'line', confers: { lap: 3 } } },
interpret: {
  gate: c => [c.amount === c.target.gate + 1 && fx.set(c.target, 'gate', c.amount)],
  lap: c => c.target.gate < c.amount ? [] : [fx.set(c.target, 'gate', 0), fx.add(c.target, 'lap', 1) /* and the score on the last lap */],
},
```

That is about eight more lines and no escape. I did not ship it because the personalized rule needs to know who is
last, and laps-and-gates only say which stretch a kart is on: with four stretches, the two rearmost karts are usually
on the same one. A true standing needs distance along the route, so the world has to know the route — and once it
does, counting gates by hand beside it would be building the framework's insides. If `Basics.place` is refused, the
eight lines above are the honest plain.

Things I wanted and did **not** escape, because the assignment does not ask for them:

- "The race ends 20 seconds after the first kart is home." No rule can start a clock; a step's `lasts` runs from the
  step's start. As written, a player who stays connected and never finishes holds the race open.
- A finished kart should stop being an obstacle. I left that to the world kind's `finish`.

## (d) Unclear, surprising, two ways, type errors

Unclear or surprising:

- **Who is `target` when a touched thing confers something?** For an item use `target` is what was aimed at. For
  spikes to work with the stock `'hurt'` ("hurt the target"), the target of a touch conferral has to be the toucher —
  the opposite of `on.touch`, where the toucher is `who` and the thing is `target`. I read it that way and wrote every
  `interpret` rule against `c.target`. If I am wrong, boost pads boost themselves.
- **What does `count` default to with no `each`?** "One per entry of `each`" — zero? endless? I wrote `count: 1`.
- **What does a rematch do?** Same Room or a new one, are scores reset, are watchers seated. My `until` ends the race
  at once if scores carry over.
- **`judge: 'tick-start'` and follow-on actions.** A trigger (`lap` at least 3 → raise `finish`) would have been the
  data form, but a follow-on runs "after this one commits", and nothing says whether it is still judged against the
  start of the tick. The dead heat depends on that, so I avoided triggers.
- **`fx.patch` cannot count under `tick-start`.** Two rules in one tick that each write `finished: c.state.finished + 1`
  lose one. Metrics have `fx.add`; Room state has no increment. I count finishers from `score` instead and keep no state.
- **Units of `damage` where vitality is `'na'`.** I assumed the scale of 100, so a pistol arrives as 30.
- **A sound that lasts.** `cues` is keyed by "the action or effect it plays on". An engine note is neither: it runs
  while a body is under throttle and its pitch follows speed. I assumed the world kind owns a looped cue called
  `engine` and that `cues: { engine: 'two-stroke' }` swaps its sound. `Cue` has no way to say "looped" or "pitched by".
- **Is a "custom engine sound" code at all?** By the folder convention, dropping `engine` audio beside the game might
  be enough, with no line in `personalized.ts`. I wrote the `cues` line so that the patch shows it.
- **`look: 'night'`** is an asset flavour. Night on a track is also lighting (headlights, dark edges); I do not know
  whether a flavour can carry that.

Two ways to say one thing:

- A pad's effect: `confers` on the thing + `interpret`, or `on: { touch: { boost: … } }`. I chose `confers` because
  the number stays on the map as data.
- The end of the race: a step's `until`, `core.resolve: { when }`, a function `core.resolve`, or `fx.resolve` from the
  `finish` rule.
- The lap count: a field of the course (what I did), a `triggers` test on a `lap` metric, or a number in `state`.
- Finishing order: `score` + by-score, or `Outcome.ranks`.

Type errors on the way: none. Things I expected to fail and that passed: the template strings `` `${c.amount}s` ``
as a `Duration`; `{ also: rule }` inside `interpret` in the patch; `world: { course: { laps: 5 } }` as a patch of a
union of world kinds.

## (e) What I would change in the API

1. Add a top-down world kind with an avatar option for walking or driving.
2. Add a course (ordered gates, laps) to the real-time world kinds, raising `lap` and `finish` and giving every body
   a `place`.
3. Let a world kind give stock meanings to motion words the way health gives `damage` one, so that
   `confers: { boost: 1.5 }` works with no rule; keep `fx.boost` / `fx.spin` for rules that differ.
4. Add a resolve word for races — `'by-finish'`: ranked in the order each traveler reached a test, ties shared — and
   let `Outcome.ranks` hold a tie (`(Thing | Thing[])[]`).
5. Say in `Ctx` what `who` and `target` are for a touch conferral.
6. Let a legend entry carry a `name`, and say what a thing with no `piece` is physically.
7. Add an increment for Room state (`fx.bump('finished', 1)`), or say that `fx.patch` is unsafe under `tick-start`.
8. Say what an escaped spine must state for the six core answers, and give it a typed place to state them.
9. Let `enter` say "lobby; latecomers watch" without `rounds`.

## (f) Counts

- Rule functions in `plain.ts`: **4** (`finish`, `boost`, `spin`, `damage`). Lines inside them: **4**, one each.
- Lines in `plain.ts` that answer one of the six core things: **2** — `core: { vitality: 'na' }` and the `rounds`
  line (enter, eliminate, resolve). The `finish` rule feeds resolve but does not answer it.
- Lines in `personalized.ts` that restate something `plain.ts` already said: **0**. The boost rule is added with
  `also`, not rewritten; `world: { course: { laps: 5 } }` repeats two keys of the path and no value.
