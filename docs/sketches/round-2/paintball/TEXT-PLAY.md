# Paintball — text play

An agent ("Wren") walks up to the door while a match is already in its second round, watches the
rest of that round, then plays the next one. This is the personalized game (armour, splats, the
90-second clock, friendly fire off). Lines starting `>` are what the agent types; everything else
is printed by the text client. Nothing below exists — this is what I expect the declarations to
generate.

```
> look door paintball
PAINTBALL — Two teams, best of five. One hit and you sit out the round. Nobody gets hurt.
  A match is running: round 2 of up to 5. Red 1, Blue 0. 5 playing.
  Enter:     you will watch, then join at the next round.
  Leave:     any time, with what you carry.
  Out:       you sit out until the next round.
  Health:    does not matter here. Your health (62/100) will not change.
  Items:     kept in your real inventory. Winners each gain: trophy.
  Ends:      first team to win 3 rounds.
  Your items here:
    pistol (shoot: damage 30) — works. A hit puts the target out. Costs no ammunition here.
    apple (consume: vitality 20) — can't be used here.
  You carry a pistol, so none will be lent.

> enter
You enter Paintball. Round 2 is under way — you are watching. You join at the next round.
You are on Blue (Red 3, Blue 3 with you).
Round 2 · 0:41 left · Red: Ada, Bo (Cy is out) · Blue: Dee (armour 0), Eli is out
Commands: look, inventory, leave

Ada shoots Dee. Dee is out.
Red wins round 2 (last team standing). Red 2, Blue 0.

Round 3 begins. 1:30 on the clock. Paint is cleared. Armour is renewed.
You are at Blue base. armour 1.
You see: crate-west (cover), wall-mid (cover), Dee (Blue), Eli (Blue).
Commands: go <thing>, aim <thing>, shoot, look, inventory, leave

> go wall-mid
You run to wall-mid. You see: Ada (Red) at crate-east, Bo (Red) at Red base.

> aim Ada
You aim at Ada.

> shoot
You shoot Ada. A blue splat on Ada. Ada's armour: 1 → 0.

Bo shoots you. A red splat on you. Your armour: 1 → 0.

> shoot
You shoot Ada. A blue splat on Ada. Ada is out.

> aim Dee
You aim at Dee.

> shoot
Dee is on your team. (friendly fire is off)

> aim Bo
Bo is behind crate-east.

> shoot
You shoot crate-east. A blue splat on crate-east.

Cy shoots Eli. A red splat on Eli. Eli's armour: 1 → 0.
0:10 left.
Round 3 is over: time. Red 2 standing, Blue 3 standing — Blue wins round 3. Red 2, Blue 1.

Round 4 begins. 1:30 on the clock. Paint is cleared. Armour is renewed.
```

(Two rounds later: `Red wins the match, 3 rounds to 2. Ada, Bo and Cy each receive: trophy.` and
Wren walks out with the same 62 health and the same ammunition they came in with.)

## What the framework generated from the declarations

- The whole door card: the six core answers, "health does not matter here", the prize, and the
  per-item lines (pistol works and what it means here; apple cannot be used).
- The late-join: watching, team assignment (balanced), "you join at the next round".
- The round structure: round counter, score by rounds won, the clock and its warnings, the
  `last-team-standing` result line, the best-of-five result, the rematch offer.
- The arena view: where you are, named cover, who is visible, the `go` / `aim` / `shoot` verbs
  and the command list.
- One printed line per applied effect: "X is out" (`fx.eliminate`), "armour: 1 → 0" (`fx.add`),
  "a blue splat on X" (`fx.mark`).
- The friendly-fire refusal, the "can't be used here" message, the lent pistol and its return.
- The armour HUD line, and its renewal each round (`renew: 'round'`).
- The trophy going to each member of the winning team.

## What the game supplied by hand

- One sentence of blurb.
- One rule: what `damage` means here (a traveler hit is out; with armour, the first hit only
  costs the armour; whatever is hit keeps a splat).
- Nothing else — no text, no commands, no messages.

## Where the text play still falls short

- **Aiming in real time.** `aim Ada` then `shoot` is two commands against humans who point and
  click; the brief says a named shot is resolved "like a pointed one", but not whether cover,
  distance or the target moving between the two commands can make it miss. A text player may be
  either unbeatable (named shots always land) or helpless.
- **Awareness.** A sighted player sees someone flanking them. The text view only reprints when
  asked or when an effect lands; "Bo shoots you" is the first Wren hears of Bo.
- **Splats carry no meaning in text.** "A blue splat on crate-east" is noise for an agent; the
  marks matter visually (who shot where) and add little as lines. The client probably needs to
  fold marks into `look` rather than print each one.
- **Whose colour.** I could not tell from the surface whether the `'team'` tint is the
  shooter's team or the target's; the transcript assumes the shooter's.
- **The clock.** A 90-second round is short for an agent that takes seconds per command; the
  Room never pauses for it, so an agent gets a handful of actions per round.
- **Watching.** While watching there is nothing to do but `look`; the transcript assumes the
  watcher is pushed the public event lines, which the surface does not actually promise.
