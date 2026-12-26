# Paintball — notes

## (a) Line counts

Non-blank, non-comment lines, counted by hand (nothing was run).

| File | Lines |
|---|---|
| `plain.ts` | 16 |
| `personalized.ts` | 12 |

Of the 16 plain lines: 2 are the import and the closing brace, 2 are door text, 4 set up the
world, teams and loaner, 6 are the shared core, 1 is the interpretation, 1 opens `game({`.

The plain file has exactly one line of logic. The game keeps no private Room state of its own:
score, round number and who is out all belong to the imagined `rounds` and `teams` pieces.

## (b) Five biggest sources of boilerplate or friction

1. **Two core lines say nothing.** `exit: 'default'` and `acquire: 'default'` exist only
   because silence is a load error. They are 2 of 16 lines, and `'default'` does not tell a
   reader what will happen. I also could not tell whether `acquire` should be `'default'` or
   `'n/a'`: the game has no pickups, but it does hand out a trophy.
2. **"Round" is said in four places with nothing tying them together.** `enter.during:
   'spectate-then-join-next-round'`, `eliminated: 'out-until-next-round'`, `resolve.rounds`,
   and the metric's `resetEach: 'round'`. Remove rounds from the game and four keys must change
   together; get one wrong and the game loads but misbehaves.
3. **The interpretation is a function, so nobody else can read it.** The door cannot say what
   `shoot` does here, the text client cannot describe it, and friendly fire could not be
   expressed as "the game ignores teammate hits" in a way the framework sees. Friendly fire
   therefore became a framework flag, which forces the framework to know which affordances
   count as hostile.
4. **`.with()` can only replace, not wrap.** Armour is "one more step in front of the plain
   rule", but the personalized file has to restate the whole `shoot` handler, including
   `eliminate(target)`. If plain's rule changed, personalized would silently keep the old one.
   The merge rules are also unclear at the edges: `teams: 2` merged with
   `teams: { friendlyFire: false }` works only if shorthands are expanded first, and I do not
   know whether an array such as `lend` would be replaced or appended.
5. **A game metric is declared twice.** `const armour = metric(...)` then `metrics: [armour]`.
   Forgetting the second line is an easy mistake. The alternative, declaring metrics inline and
   having the handler receive them typed, depends on TypeScript inferring one property of an
   object literal from another, which I did not trust.

## (c) Things I had to invent that the brief did not cover

- **Teams.** The brief never mentions them. I invented auto-balancing, default names and
  colours, per-team outcomes, `traveler.team`, and friendly fire.
- **Rounds as a real thing.** The brief names "spectate-then-join-next-round" and a turn
  manager, but nothing between a Room and a turn. I invented a round with a win rule, a reset,
  a clock and a time-out verdict.
- **A round-length lifetime.** The brief's metric scopes are Room, Game-across-visits and
  Realm. Armour needs "back to 1 every round", so I added `resetEach: 'round'`.
- **Loaned items.** A traveler with no pistol cannot play, and items are never copied. I
  invented a Room-owned instance that is lent and returns on exit. I did not work out what
  happens if the borrower tries to trade it or drop it into a container.
- **Who decides that a shot landed.** I assumed the framework and the item own aiming, the
  projectile, range, fire rate and ammunition, and that the game only hears about a use that
  landed on a traveler. The brief says nothing about any of these. Ammunition I ignored
  entirely.
- **Prize delivery.** `prize: 'trophy'` hides three questions: what happens when a winner's
  backpack is full, whether a winner who left before the end is paid, and whether the trophy
  says what it was won for. I assumed "present members, never fails, plain shared trophy" and
  am not confident in any of the three.
- **A join policy per phase** (`before` / `during`).
- **Deriving one game from another** (`plain.with`).
- **A cue with a lifetime and a computed colour** (`lasts: 'round'`, `tint` as a function).
- **Text commands that name a target** (`move to c1`, `shoot Ana`) for a ticked game.
- **The camera.** A shooter on one family TV and the same shooter on four friends' laptops want
  different views. I wrote nothing and assumed the layout knows.
- **When the lobby starts the match** (minimum players, ready-up). Assumed default.
- **What an eliminated player is** while out. I assumed a bodiless spectator who cannot be hit.

## (d) Where two ideas in the brief overlapped or pulled against each other

- **"Silence is a load error" against "a game that customizes nothing should be nearly
  empty".** See friction 1. The six answers are the largest single block in the plain file.
- **Join policies are listed as alternatives, but this game needs two at once**: a lobby before
  the match and spectate-then-join during it.
- **Three ways to say "this player is out".** The core `eliminated`, a Room-scoped flag metric,
  and a Condition (a carried status with a clock, which is exactly what "out until next round"
  is). I used the core one. A Condition was the closest fit in shape but is defined as
  travelling with the traveler, which this must not do.
- **The game interprets the pistol, and so do materials.** My `interpret.shoot` turns damage 30
  into "out" when it lands on a traveler. When the same shot lands on a wall, the material
  reacts to the raw affordance, so glass in a paintball arena would still shatter. One
  affordance has two interpreters and the game controls only one of them unless it also
  re-mixes materials.
- **"Cues never change state" against paint that stays on the wall.** A splat that lasts the
  round is visual state. A latecomer or a reconnecting phone will not see splats made before
  they arrived unless the cue is secretly state.
- **All-or-nothing effects against a prize at resolve.** If one winner's grant fails, the brief
  says the whole action is undone, which would undo the end of the match. Marking it
  best-effort means that winner gets nothing. Neither is acceptable for a trophy.
- **"Compatible by default" against a fair match.** Because interpretation is by affordance,
  not by item, every carried thing with `shoot` works: a rifle or a machine gun from another
  game is a paintball gun. The damage number is ignored, which is fair, but fire rate and range
  are not, which is not. Restricting to pistols is one line, but it is a line the plain game
  does not have, so the default is the unfair one.
- **Triggers are data so the door can warn; interpretations are code so it cannot.** The door
  can say "health does not matter here", but not "your pistol will mark people out".
- **Ticked timing against the text client.** "Do everything a player does, as text" is easy for
  a button and hard for a thumbstick held for half a second.
- **"Health is untouched" has two possible meanings.** I took `vitality: 'n/a'` to mean the
  game can neither read nor write health. A traveler at 0 health can therefore walk in and
  play. That seems right for paintball, but the brief does not say whether a 0-health traveler
  can go anywhere at all.

## (e) What I would change in the model to make this game simpler

- **Make the round a first-class level between Room and turn.** One `rounds` declaration would
  then imply the late-join boundary, the scope of elimination, the reset of round-scoped
  metrics and the clock. That removes three of the four scattered mentions and turns
  `eliminated` and `enter.during` into derived answers.
- **Let built-in pieces answer the core six.** If `teams` and `rounds` are present they already
  determine exit and elimination. The loader could print the resulting six-row table (and put
  it on the door) so the answers stay explicit without each being typed. Only `vitality` and
  the interpretation would remain for this game to say.
- **Make teams first-class**, including friendly fire, since "who may affect whom" is something
  the framework must know anyway to describe the game.
- **Offer a data form for the common interpretations**, such as `shoot: 'eliminate'`, with the
  function as the escape hatch. The door, the text client and the "can't use that here"
  message could then describe the game with no hand-written text.
- **Let a derived game wrap a handler, not only replace it**, or model "absorbs one hit" as a
  metric role (a shield in front of elimination) so armour is one data line and no logic.
- **Add a round or until-reset lifetime to metrics**, or merge Conditions with timed flags so
  that "out until next round" and "armour for this round" are the same kind of thing.
- **Say where a grant goes when it cannot fit**, for example a Realm mailbox collected at the
  hub, so that prizes never fail and never undo a resolve.
- **Define loans**, since any game that reuses another game's items needs them for travelers
  who arrive empty-handed.
- **Say which interpreter wins when an affordance lands on the world**, the game or the
  material.
- **Give cues an optional lifetime that the snapshot carries**, or admit that lasting marks are
  state and model them as such.
