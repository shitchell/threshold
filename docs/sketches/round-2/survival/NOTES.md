# survival — notes

## (a) Check script lines

First run (game files and escapes written, before the two markdown files):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/survival","tsc_errors":0,"plain_lines":19,"personalized_lines":8,"escapes":2}

Run I finished on:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/survival","tsc_errors":0,"plain_lines":19,"personalized_lines":8,"escapes":2}

The first run was already at zero, so no code changed between them. Zero type errors says the shapes fit; it
says nothing about the item ids, piece names, cue key and HUD module names, which are all unchecked strings I
guessed (see (d)).

## Spine

**`world: { kind: 'first-person' }`, alone.** It was obvious. The row in the table above `Core` reads like the
assignment: enter any time where you last stood, leave, respawn, inventory, no resolve, Room kept forever. I
did not seriously consider another. I looked at `arena` for a minute because it "raises what first-person
raises", and dropped it: it is a library layout with team bases and a Room kept until empty. I never
considered `rounds` or `turns`; nothing in this game has a round or a turn.

## (b) Five biggest sources of boilerplate or friction

1. **Items are invisible.** The game stands on eight shared items (pistol, ammo-9mm, canned-beans,
   spoiled-meat, bandage, cash-bill, wallet, and a backpack I ended up not naming) and the surface gives no
   catalogue, no type for ids, and no way to say "I need an item that confers X". Half of the assignment —
   the wallet holding many thin bills, spoiled food conferring `poisoned`, a pistol spending a round — is
   true only if the shared definitions say so. I cannot check it, state it, or be told at load that it is false.
2. **Adding to a stock meaning means restating it.** Food should heal as usual *and* lower hunger. `interpret`
   replaces the unasked `'heal'` (I assume), so the rule re-says `fx.heal(c.target, c.amount)`. `extend` has
   `{ also: rule }` for exactly this; `game()` does not.
3. **Death with real health is three effects in a function.** Drop everything, heal to full, reset hunger —
   plus `endsOn: 'eliminate'` on poison so the respawn is not a death loop. All of it is what any real-health
   respawn game writes, none of it is visible to the door.
4. **Recurring harm has no home.** `drift` moves a metric of mine but not health; a trigger fires on meeting a
   test; a condition has a clock and no body. Starvation needed an escape.
5. **Pieces are named twice.** `chest: { piece: 'chest' … }`, `zombie: { piece: 'zombie' … }` — I could not
   tell whether the key alone picks the library piece, so I said it twice.

## (c) Escapes

1. `interface Basics<M> { readonly contents: Thing<M>[] }` — "loot all" must issue one best-effort move per
   item in the chest. A rule can point at the chest but cannot list what it holds; nothing on `Thing` or
   `WorldView` does. Without it the feature cannot be written at all. `fx.give` is the wrong tool: overflow
   goes to the Realm mailbox instead of staying in the chest.
2. `interface GameDef<S, M> { ticks?: Record<string, Rule<S, M>> }` — what one tick of a condition's clock
   does to its holder. Needed so `starving` (a local condition, `while` hunger ≥ 100, `pace: '30s'`) hurts.
   The surface gives a local condition a test and a pace and then nothing to do.

## (d) Unclear, surprising, two ways, and type errors

Type errors: **none** — the first run was clean. That is partly because so much is `string`.

Unclear or surprising:

- **Arriving with 0 health.** I wrote nothing and took the built-in trigger: the door warns, the traveler is
  eliminated on entry, drops what they carry, respawns at full health. But the file does not say that a
  trigger is evaluated on entry, nor whether an `on.enter` rule would run before it (so a Game could choose
  "you crawl in at 10 health" instead). It also makes this Game a free full heal for anyone who arrives dead
  and empty-handed, because the wake-up rule cannot tell an arrival from a death here.
- **Order of `on.eliminate` and the stock respawn.** "Dying drops your inventory where you fell" is only true
  if my `fx.drop` applies before the traveler is moved to the respawn point. The file says a rule ADDS to the
  stock behaviour, not which comes first.
- **Where is the respawn point in `first-person`?** `at` is "a place id, or a map cell"; a first-person world
  has neither, so I could not place a `zone: 'spawn'` thing and left it to the spine.
- **Does `interpret.vitality` replace the unasked heal, or add to it?** I assumed replace.
- **Does a use raise an action named after its verb?** "An item use arrives with the aimed thing as its
  target" — arrives as what? If `on.consume` exists and adds to the stock meaning, the hunger rule is shorter
  and restates nothing. I used `interpret` because it is the documented path.
- **`conditions.poisoned: { endsOn: 'eliminate' }`.** I read an object without `while` as "honoured, with
  options". Carried versus local hangs on whether `while` is present, which is easy to get wrong.
- **What does `poisoned` do here, how fast, and when does it end by itself?** Not stated; I accepted it.
- **A loaner in a Room kept forever.** `lend` is "taken back when the Room ends", and this Room never ends.
  Does a lent wallet walk out of the door? Is it dropped on death with the rest? (My rule drops it.)
- **Does `acquire.limit: '25kg'` replace the containers' own volume fit, or stack on top of it?** The
  personalized game is "weight in place of volume"; if a carried container still refuses by litres, the patch
  does not deliver that and there is no way to switch volume off.
- **Stated or inherited zombie numbers.** I gave `health: 60` and `confers: { damage: 15 }` because I could
  not tell what the library piece brings, or in whose units.
- **Cue key for a shot.** I wrote `cues: { shoot: … }`, guessing the key is the verb. The listed examples
  (wrong, jump, hurt, resolve, travel) do not include one for an item use.
- **HUD module names** are free strings: 'conditions', 'hunger', 'score', 'inventory' are guesses.
- **Who killed whom.** In `on.eliminate` nothing carries the killer, so a kill cannot be credited or scored.
  This game did not need it; the next shooter will.

Two ways to say one thing:

- **Limited room:** a container item with its own capacity (a backpack) versus `core.acquire.limit`. I used the
  core limit, because it is the only one of the two a patch can turn from litres to kilograms, and so the
  "backpack" in this game is the capped inventory rather than an item.
- **Recurring state on a traveler:** a trigger that raises an action versus a local condition with `while`.
- **Killing something:** `interpret: 'eliminate'`, `fx.eliminate`, or hurting to 0 and letting the trigger fire.
- **Naming a piece:** by key, or by `piece`.

## (e) What I would change

- `Thing.contents` (escape 1), or better a stock **`fx.take(from, to, 'all')`** that is best-effort per item
  and prints one summary line. "Loot all" is every looting game's button.
- Give a condition a body as data: `starving: { while: …, pace: '30s', does: { hurt: 2 } }`. Then the door can
  print "starving: −2 health every 30 s" and no rule is written.
- Make death data: `core.eliminate: { respawn: { drops: 'all', health: 'full', reset: ['hunger'] } }`. The door
  could then say "dying here drops everything you carry", which today it cannot know.
- Let `interpret` take `{ also: rule }` in `game()` as it does in `extend()`.
- State what a trigger does on entry, and let `core.enter` or the door answer "arrives at 0 health" as data:
  `arriving: { healthAtLeast: 10 }` or `'eliminated'`.
- Type item ids, piece names, cue keys and HUD module names as unions generated from the shared libraries, so
  a wrong id is a type error and the editor lists what exists.
- Say how to place a thing in a first-person world (coordinates, or `near: <thing id>`).

## (f) Counts

- Rule functions in `plain.ts`: **4** (`ticks.starving`, `interpret.vitality`, `loot all`.do,
  `on.eliminate.traveler`). Lines inside them: **4** — each is a one-line arrow, sharing its line with its key.
- Lines in `plain.ts` that answer one of the six core things: **2** (the `core` line: vitality and acquire; the
  `on.eliminate` line: what a respawned traveler wakes with). A third, the `conditions` line, carries
  `endsOn: 'eliminate'`, which exists only to make respawning safe.
- Lines in `personalized.ts` that restate something `plain.ts` already said: **0**. Two lines re-walk a path of
  keys to reach what they change (`core.acquire.limit`, `world.things.zombie`), but restate no value.
