# Notes — text-adventure

## (a) Check script lines

First run (also the run I finished on; no code changed after it):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/text-adventure","tsc_errors":0,"plain_lines":25,"personalized_lines":21,"escapes":4}

Zero errors on the first run says less than it seems to. Most of what I was unsure about sits in
places the checker cannot see: `Record<string, …>` keys (`messages`, `refuse`, `conditions`, `on`),
HUD options typed `object`, and ids in strings.

## Spine

I chose the `text` world kind, alone. It was obvious: the declaration file describes it as "a world
of pure text: look, go, examine, take, drop, inventory", the spine table has a `text` row, and the
brief says "a world of pure text is drawn as text in the page".

I did seriously consider adding `turns` beside it, because the assignment says the troll is fought
"in turns". I rejected it: `turns` covers the whole Room and its seats are travelers, so two
travelers exploring would have to wait for each other to walk, and the troll would still have no
turn. That left the troll's turn with no home, which is escape 1.

## (b) Five biggest sources of friction

1. **A creature cannot take a turn.** The fight is the centre of the game and the API has no way to
   say "the troll acts after you act". `turns` is for seats. Without the escape I would have had to
   re-write `interpret.damage` and `interpret.vitality` only to add a counter-blow, which loses the
   unasked pistol and apple.
2. **"Shown as five wounds" has no presentation-only form.** The one way to get "five" is
   `core.vitality.ceiling`, which changes the units of every number plain wrote. A patch would have
   had to restate the troll's health, the troll's blow and the sword's blow. Numbers in rules and
   thing data are in the Game's units, so a scale cannot be changed by a patch without touching them.
3. **Saving progress is three separate knobs that affect each other.** `room.keep` keeps the Room;
   the `enter` answer decides where a returner stands (text: always `start`); health mode decides
   what they return with. `keep: 'forever'` also silently turns health real. Nothing says a returner
   resumes as they left.
4. **Room-only things are second class.** The pistol needs no line at all. The sword needs an action
   with a literal number, because a Room-only thing has `confers` but no verb. The troll cannot drop
   the key through `drops`, because `Loot` names real items only, so that became a rule. Nothing says
   what happens to a carried Room-only thing when its carrier leaves or is eliminated.
5. **Refusal wording is spread over three places and one is missing.** Item uses go in `refuse`,
   stock messages go in `messages` (an open list: I know four ids), and the refusal of one of my own
   actions cannot be worded at all.

## (c) Escapes

1. `ThingDef.takesTurns` — the troll takes its turn after each act a traveler makes in its place,
   hitting them with what it `confers`. Needed because nothing gives a creature a turn.
2. `Hud.health: { steps, lost }` — show health as five steps and call a lost one a wound, in the
   meter and in the text client. Needed because `ceiling` is a rules change, and HUD options are
   untyped. The checker would have accepted any object here without the escape; I declared it anyway
   because I was inventing the options.
3. `Core.reenter: 'as-left'` — a returning traveler resumes in the place they left, with the
   Room-only things and the borrowed health they had. Needed because the text world always enters at
   `start`, and no `enter` word asks for anything else. I wanted `enter: 'resume'`.
4. `Action.refusal` — the message when an action is sent without its target, `holding` or `when`.
   Needed for "attack with no sword" and "unlock with no key".

## (d) Unclear, surprising, two ways, type errors

Type errors hit: none.

Unclear:

- **Are `arrive`, `take` and `drop` raised before or after the move?** If a rule on `arrive` returns
  `fx.refuse`, is the traveler kept out? This decides whether a locked exit can be written. `exits`
  is direction → place id with no condition. I did not need a locked exit (my door is the way out,
  and unlocking it resolves the Room), but most text adventures do.
- **What "within reach" means for `target` in a text world.** I assumed "in the same place".
- **Where a carried Room-only thing goes** when its carrier exits or is eliminated. If the key
  vanishes with a dead traveler the game cannot be won. I assumed it drops where they stood.
  `fx.drop(who)` would also drop their real items, so I could not write it myself.
- **`c.item` in an action with `holding`.** Is it the held thing? If so the sword could carry its own
  number in `confers` and the rule could read `c.amount`.
- **`endsOn` names an action.** Is an item verb such as `consume` an action name? I wanted "eating
  cures poison" and could not tell, so I added a spring and a `drink` action. Also: whose action ends
  it — I assumed the afflicted traveler's.
- **`conditions: { poisoned: true }`** — what pace and what end does that give in a text world? I
  wrote both because I could not tell.
- **`room.many` for the text world.** The spine table has no column for it. With a kept Room, which
  Room does a returning traveler rejoin?
- **`fx.once`** is once per Room. A trap that fires once per traveler has no obvious form.
- **`winners: 'everyone'`** — does it include a traveler who was eliminated and sent to the hub?
- **Eliminate is `leave` and health may be real.** With `keep: 'forever'` a traveler would walk into
  the hub at 0 real health. The table does not say what that means.
- **HUD options and the text client.** Does a module's style change the text health line?

Surprising:

- `keep: 'forever'` changes the health mode to real. I chose `until-resolved` partly to avoid it.
- A thing with `health` is eliminated at zero like a traveler, with no word from me. That was a
  pleasant surprise, and `on.eliminate.troll` read exactly as I hoped.
- There is no way to read what a traveler carries inside a rule. `holding` covers the simple case.
- No metric kind holds a word or a place, so "where I am" cannot be a saved metric.

Two ways to say one thing:

- Ending the Room: `fx.resolve` in a rule, `core.resolve` as data, or `core.resolve` as a function.
- The troll's blow: a number in `confers`, or a literal in a rule.
- Poisoning: `fx.afflict`, or a thing that `confers: { poisoned: … }`.
- Turning the pistol away: `refuse.pistol`, `refuse.shoot`, `refuse.weapon`, or an `interpret.damage`
  rule that returns `fx.refuse`.
- Wording: `messages`, `refuse`, a cue's `text`, and `fx.say`.

## (e) What I would change

- Give a creature a turn (escape 1), or let `turns` be scoped to a place and seat a creature.
- Let `drops` and `holds` name Room-only things, so "the troll drops the key" is data.
- Let a Room-only thing have a verb, so a sword with `confers: { damage: 20 }` works like the pistol
  and needs no action.
- Conditional exits as data: `exits: { north: { to: 'vault', needs: 'key', else: 'It is locked.' } }`.
- A refusal message on an `Action`.
- An `enter` word for "as you left", available to every world kind.
- Type the options of the built-in HUD modules, and say whether they reach the text client.
- A place text that can depend on state, or a second text once something in it is gone.
- A way for one rule to replace the printed line of its effect.
- Close the `messages` ids into a typed list, so a wrong id is an error.

## (f) Counts

- Rule functions in `plain.ts`: 3 (`attack.do`, `unlock.do`, `on.eliminate.troll`). Lines inside
  them: 3, one each.
- Lines in `plain.ts` that answer one of the six core things: 2 — `core: { vitality: 'health' }`, and
  the `unlock` line, whose `fx.resolve` is the text world's resolve.
- Lines in `personalized.ts` that restate something `plain.ts` already said: 0. Five lines re-name a
  path into plain (`actions.attack`, `actions.unlock`, `world.things`, `on`, `core`) but repeat no
  value.
