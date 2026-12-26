# Paintball — text play

An agent, `scout`, plays the **personalized** game through the text client. It arrives while
round 2 is running, watches the end of it, and plays round 3. It carries a pistol and an apple,
has 64/100 health and is `poisoned` (both brought from a survival game).

Lines starting with `>` are typed by the agent. Everything else is printed by the client.
`[m:ss]` is the round clock counting down.

```
HUB — doors: survival-island · paintball · trivia
> door paintball

PAINTBALL — Two teams. One hit and you are out until the next round.
  room "backyard": in progress · round 2 of best-of-5 · Red 1 – Blue 0 · 3 players
  if you enter now: you watch, then join at the start of round 3
  health: not used here — your 64/100 will not change
  conditions: poisoned does nothing here (its clock is paused)
  usable here: pistol (shoot)
  not usable here: apple (consume)
  on loan if you need it: pistol — you already carry one
  commands: enter · back
> enter

[spectating] round 2 · 0:38 left · Red 1 – Blue 0
  Red: Ana (armour 0) · Bo (armour 1)      Blue: Cy (armour 1)
  commands: look · inventory · leave
[0:31] Bo shoots Cy. Cy: armour 1 → 0. Red paint-splat on Cy.
[0:24] Cy shoots Ana. Ana is out until the next round. Blue paint-splat on Ana.
[0:09] Bo shoots Cy. Cy is out until the next round. Red paint-splat on Cy.
[round 2 over] Red wins the round (last team standing). Red 2 – Blue 0.

[round 3] You join Blue (Red 2 · Blue 2). You are at Blue base.
YOU scout · Blue · armour 1 · holding pistol
round 3 of best-of-5 · 1:30 left · Red 2 – Blue 0
you see: Cy [Blue] 3m west · crate c1 4m north · wall w2 9m north-east
commands: move <direction | to thing> · aim <direction | thing> · shoot [thing] ·
          hold <item> · use <item> · look · inventory · leave
> move to c1
[1:26] You are behind crate c1.
[1:21] You see: Ana [Red] 12m north, moving east.
> use apple
You can't use that here.
> shoot Cy
[1:19] You shoot Cy. Nothing happens: Cy is on your team (friendly fire is off). Blue paint-splat on Cy.
> shoot Ana
[1:17] You shoot at Ana. Miss. Blue paint-splat on wall w2.
[1:15] Ana shoots you. You: armour 1 → 0. Red paint-splat on you.
> shoot Ana
[1:14] You shoot Ana. Ana: armour 1 → 0. Blue paint-splat on Ana.
> shoot Ana
[1:13] You shoot Ana. Ana is out until the next round. Blue paint-splat on Ana.
[1:02] Bo shoots you. You are out until the next round. Red paint-splat on you.

[spectating] round 3 · 1:02 left · Red: Bo (armour 1) · Blue: Cy (armour 1)
> inventory
pistol · apple · health 64/100 (not used here) · poisoned (inactive here)
[0:00] Time. Red 1 standing · Blue 1 standing. Round drawn, no point. Red 2 – Blue 0.
```

Skipping ahead to the end of the match, to show the prize and the untouched health:

```
[match over] Blue wins 3 – 2.
You receive: trophy.
You are back in the HUB.
> inventory
pistol · apple · trophy · health 64/100 · poisoned
```

In the plain game the transcript is the same minus every `armour` mention, the round clock, the
friendly-fire line (the shot would put Cy out) and the paint-splat clauses (the default impact
cue prints instead).

## What the framework could have generated from the declarations

- **The door block.** Title and blurb (`title`, `blurb`); room status and score
  (`resolve.rounds`); "you watch, then join at round 3" (`enter.during`); "health: not used
  here" (`vitality: 'n/a'`); the condition line (the game opts into no conditions); usable and
  unusable items (the keys of `interpret` against the affordances the traveler carries); the
  loan line (`lend`).
- **The status header.** Team (`teams`), armour (`metrics`), held item, round number, clock and
  score (`resolve.rounds`, `timeLimit`).
- **"You see".** Travelers and named world pieces of the `arena` layout, with bearing and
  distance, limited to what the player's camera would show.
- **The command list.** `move`, `aim`, `hold`, `use` from the default avatar controls; `shoot`
  from the affordance verb of the held item, offered because `interpret` has a `shoot` key;
  `look`, `inventory`, `leave` exist in every game.
- **Event lines.** Each is an applied effect read back: `armour 1 → 0` from
  `armour.add(target, -1)`; "is out until the next round" from `eliminate` plus the
  `eliminated` policy name; round and match results from the `rounds` piece; "You receive:
  trophy" from the prize grant.
- **The friendly-fire refusal**, from `teams.friendlyFire: false`.
- **Cue text**, from the cue's `visual` name and the tint turned into a colour name. This is
  the shakiest item: it needs every cue to have a text form.
- **"You can't use that here"**, the default for an uninterpreted affordance.

## What the game had to supply by hand

- **`blurb`.** It is the only sentence anywhere that says, in words, that a hit puts you out
  instead of hurting you. The framework knows *that* `shoot` is interpreted here; it cannot
  know *what it means*, because the meaning is inside a function.
- Nothing else was written. That is not the same as nothing else being needed:
  - "armour 1 → 0" is a number changing, not "your armour absorbed the hit". A good line needs
    a hand-written phrase or a metric with a described role.
  - `move to c1` works only if the library layout names its pieces. If it does not, the game
    would have to name its cover by hand.
  - `shoot Ana` hides aiming. The client has to turn a named target into stick input held over
    several ticks, and decide whether a moving target is hit. None of that comes from the
    control declarations; it is a text-client feature for every ticked game, and it sets how
    fair an agent is against a human with a thumbstick.
  - A drawn round is explained only by the default time-out rule. The agent had no way to learn
    that rule before the clock ran out, short of the door printing it.
