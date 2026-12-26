# Paintball — notes

## (a) Check script lines

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/paintball","tsc_errors":0,"plain_lines":13,"personalized_lines":13,"escapes":2}

Run I finished on: identical (the code files did not change after the first run; only the two
`.md` files were added).

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/paintball","tsc_errors":0,"plain_lines":13,"personalized_lines":13,"escapes":2}

Zero type errors on the first run proves less than it sounds: almost everything this game leans
on is a default or a stock word the checker cannot see (see (d)). The types said yes; whether the
framework would do what I assumed is a separate question.

## Spine

**Chosen: a world (`arena`) combined with `rounds`.** It was obvious, and the declaration file
made it so: the spine table has a row for exactly this ("a world + rounds: rounds answers enter,
eliminate ('out-until-next-round') and resolve; the world answers the rest"), `Rounds` has
`bestOf` and `wonBy: 'last-team-standing'`, and the arena kind is described as "a library layout
with team bases and named cover". Three of my assignment's sentences (out until the next round;
latecomers watch and join at the next round; best of five) are that row's answers word for word.

Did I seriously consider another? Briefly, two:

- `arena` alone, with rounds built by hand from room state and `fx.place`. Rejected at once: it
  would rebuild the round counter, the late-join boundary and "out until next round" from
  unrelated pieces, which the brief forbids and the table makes unnecessary.
- `rounds` alone with a `bare` step and no world. Not viable: shooting needs bodies in a space,
  and aim comes from the world kind.

What I did hesitate over was not the spine but **vitality inside it** (see (d), first item).

## (b) Five biggest sources of boilerplate or friction

1. **The stock word `'eliminate'` was unusable, so the one rule exists only to filter the
   target.** `interpret: { damage: 'eliminate' }` is the sentence I wanted, as data. But stock
   eliminate "eliminates the target", and `fx.eliminate` on a piece means "gone, leaving its
   drops" — so a paint shot at a crate would delete the cover. The data form with
   `target: 'traveler'` fixes that but, as documented, makes any other aim a *refusal*, i.e. you
   cannot pull the trigger while pointing at a wall. Neither is paintball, so plain carries a
   rule function whose whole content is `kind === 'traveler' &&`.
2. **Personalizing a rule means restating it.** Armour has to *prevent* the base's eliminate, and
   `{ also: rule }` can only append. So the patch replaces the rule and re-says "a traveler hit
   is eliminated". There is no way to say "before the base rule, if armour, spend it and stop".
3. **The verb's cost cannot be waived** (escape 1). The cross-game item story gives a game the
   *meaning* of a conferral but not the *price* of the verb, and for a "nothing here follows you
   out" game the price is the part that leaks.
4. **A round clock has no ending** (escape 2). `lasts` is one word; what it means when it fires
   under `wonBy` took an escape and a paragraph.
5. **`teams: 2` then `teams: { friendlyFire: false }`.** The scalar form and the object form of
   one key mean the patch silently swaps one for the other (a scalar is replaced, not merged). It
   works here because `count` defaults to 2; had plain said `teams: 3`, the patch would have had
   to restate the count or quietly drop a team.

## (c) Escapes

1. **`GameDef.free?: string[]`** — verbs whose mechanics cost nothing here (`free: ['shoot']`).
   Shooting "spends a round" of the traveler's real ammunition. Without this, a paintball match
   empties a survival magazine; a traveler who arrives with an empty pistol cannot play and is
   not lent one (they have one); and nothing says a loaner is loaded. With no ammunition and no
   clock (plain has none) a round can never end. `interpret` re-means the number, `refuse` turns
   the verb away; nothing touches the cost. Used in `plain.ts`.
2. **`Rounds.timeout?: 'draw' | 'most-standing'`** — what a round's clock running out means when
   `wonBy` has not yet produced a winner. I wanted a `wonBy`-style word; the union cannot be
   widened, no action is listed as raised when a round clock ends, and no effect awards a round to
   a side, so a rule could not do it by hand either. Used in `personalized.ts`.

## (d) Unclear, surprising, two ways to say one thing, type errors

**Two ways to say one thing**

- *"Real health untouched" has two spellings and I am not sure they are both right.* (i)
  `vitality: 'na'` plus an `interpret` for `damage` — what I wrote. (ii) Accept borrowed health
  (the default for a Room that resolves), set `ceiling: 1`, and write no `interpret` at all:
  damage hurts unasked, health hits 0, the stock trigger eliminates. (ii) is shorter (no rule,
  no code) and arguably the "designed" path. I rejected it because the pistol's 30 "arrives
  already translated" to 0.3 of a 1-point ceiling and nothing says how that rounds ("zero means
  zero" is the only rounding rule stated) — one hit might not put you out; because the door
  would say health matters here when the whole point is that it does not; and because the
  personalized armour would then be a second health-like number next to a 1-point health bar.
  A reader of the brief could defensibly pick either, and they give different doors.
- Target filtering: `Meaning.target`, versus a test inside the rule (friction 1).
- Armour could be `flag({ start: true })` + `fx.set`, or `budget({ start: 1 })` + `fx.add`. I
  took the budget because it reads as "armour 1" on the HUD and leaves room for more.

**Unclear — each of these is an assumption the game silently depends on**

- **Does `teams.friendlyFire: false` reach a rule in `interpret`?** I assumed the framework
  refuses a conferral aimed at a teammate *before* my rule runs. If it only switches off stock
  `hurt`, friendly fire is still on in this game and I would need `c.target.team !== c.who.team`
  by hand. The default value of `friendlyFire` is also not stated (plain accepts whatever it is).
- **Does `teams` default to on?** "auto-balanced sides (default 2)" could mean every Game has two
  teams or that `count` defaults to 2 once `teams` is written. I wrote `teams: 2` to be safe.
- **Is one `prize` one item, or one per winner?** "a prize for the winners". The assignment
  needs one trophy for *each member* of the winning team; I assumed that.
- **Whose team is the `'team'` tint?** `Cue.tint` documents "a colour, or 'team'"; `fx.mark`'s
  `tint` is a bare `string` and documents nothing. A splat must be the *shooter's* colour, also
  on a wall (which has no team). I assumed 'team' means the acting traveler's team. If it means
  the target's, every player is splatted in their own colour and the game is wrong. There is
  also no way to read a team's colour (`team?: string` is an id, not a tint) to pass it myself.
- **What happens to everyone at a new round?** I assumed world + rounds puts every player back
  at their team base, brings back those who were out, and (documented) clears marks. Rounds
  "owns per-round renewals" but no action is listed for "a round begins", so if survivors stay
  where they stood there is nothing to hang an `fx.place` on.
- **Do `'out'` travelers leave the space?** If their body stays, they can be shot again (a
  harmless repeat eliminate, but another splat) and can block shots.
- **`players: [2, 8]` with a lobby and a latecomer**: does the ninth traveler watch for the whole
  match, and does a latecomer who would unbalance teams still join?
- A lent pistol: is it visibly a loaner in the inventory, and can it be dropped or traded away
  before it is "taken back"?

**Surprising**

- The same pistol being different here took *less* than I expected: one `interpret` key. The
  survival game writes nothing (damage hurts unasked); this game writes one line. That part of
  the cross-game story reads well.
- Every other weapon a traveler carries (a rifle at damage 80, a sword whose `swing` confers
  damage) is also a paint marker here, since `interpret` is keyed by the conferral, not the
  item. Probably right ("compatible by default"), but a sword that puts you out at arm's length
  was not designed; turning it away needs `refuse: { swing: … }` per verb.
- `c.target` for a miss is a thing of kind 'nothing', so `fx.mark` on it is "not applicable" and
  needs no guard. Pleasant once known; I would not have guessed it without the `Ctx` comment.

**Type errors hit:** none. Both files passed on the first run, including the inference of the
new `armour` metric through `extend` into `c.target.armour` and `fx.add(..., 'armour', -1)`.

## (e) What I would change

1. Let a stock meaning say what it applies to without refusing the rest:
   `damage: { do: 'eliminate', only: 'traveler' }` (other targets: the use still happens, the
   meaning does not). Plain would then have zero rule functions.
2. Give `interpret` (or the patch) a way to stand *in front of* a base rule, not only after it —
   e.g. an `absorb` idea: `metrics: { armour: budget({ start: 1, absorbs: 'eliminate' }) }`, or a
   patch form `{ before: rule }` where returning `fx.refuse`-like "stop" skips the base. With
   (1) and this, personalized's rule shrinks to the `fx.mark` line.
3. Make the cost of a verb a first-class part of the item story, next to its meaning (escape 1),
   and say on the door "costs no ammunition here" or "uses your real ammunition".
4. State what a round clock means under each `wonBy` word, or add the word (escape 2).
5. Say whether `'team'` is the actor's or the target's team, and let `fx.mark` type its tint the
   way `Cue` documents it.
6. State `friendlyFire`'s default and its reach (stock meanings only, or every conferral).
7. In the spine table, add what a new round does to bodies in a world + rounds game.

## (f) Counts

- Rule functions in `plain.ts`: **1** (the `damage` meaning). Lines inside it: **1**.
- Lines in `plain.ts` that answer one of the six core things: **1** strictly
  (`core: { vitality: 'na' }`). Loosely 3, counting `rounds: { bestOf, wonBy }` (resolve) and the
  `interpret` line (what leads to eliminate).
- Lines in `personalized.ts` that restate something `plain.ts` already said: **1** line of logic
  (`c.target.kind === 'traveler' && … fx.eliminate(c.target)`); 3 if the `interpret: {` /
  `damage: (c) => [` wrapper lines needed to reach it are counted.
