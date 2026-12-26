# Hub — notes

## (a) Check script output

First run:

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/hub","tsc_errors":0,"plain_lines":7,"personalized_lines":14,"escapes":0}

Run I finished on (the code did not change between the two):

    {"folder":"/home/guy/code/git/github.com/shitchell/threshold/docs/sketches/round-2/hub","tsc_errors":0,"plain_lines":7,"personalized_lines":14,"escapes":0}

Zero errors on the first run says less than it looks. `plain.ts` is four lines of data, and three
of the four values are strings picked from a short list. The checker had almost nothing to check.

## Spine

**Chosen:** `world: { kind: 'hall' }`.

**Was it obvious?** Yes, at once. The `hall` entry in `Worlds` is a description of this very
assignment (a door per listed Game, preview, warning, confirmation, travel, a sealed door with the
reason, a notice of server warnings), and the core table has a `hall, cards` row with every
answer filled in and no `WRITE IT`.

**Did I seriously consider another?** One, briefly: `cards` as the plain world, with `hall` as the
desktop view. I dropped it because the assignment says travelers walk a hall and stand together,
the phone grid is listed as a personalization, and the `cards` comment says "Meant for `views`".
`rounds` and `turns` were never candidates: nothing in the hub has a round, a clock or a seat.
The trade is two-sided and confirmed, which could be read as turns, but `features: ['exchange']`
names it outright.

## (b) The five biggest sources of boilerplate or friction

1. **The spine is the whole game, so there is nothing to author.** Every behaviour the assignment
   lists as "must include" (the entry flow, the dead door, the trade with a full backpack) happens
   inside `hall` or `exchange`. I wrote none of it and can change none of it. "The hub is itself
   just a Game" is true of the file and not of the behaviour: a hub that differed from the stock
   hall in any rule (a door that opens only to travelers carrying a key, a different confirmation,
   a second hall) has no handle to do it with.
2. **`needs` restates what `kind: 'hall'` already implies.** The comment on `needs` says "hub
   only", and the three powers have no other use an author can reach: no rule can read the
   installed Games, send a traveler through a door or read server status. So the line is a
   permission slip for the world kind, written by hand. It is one of plain's four lines.
3. **A once-per-traveler message takes three declarations in three places.** The welcome needs a
   `flag` metric scoped to the Game, a rule on `enter` that reads and sets it, and a `hud` entry to
   hide the meter the flag would otherwise get. `fx.once` looks like the answer and is not: it
   fires once per Room, and the hall is one Room kept forever, so it would greet the first
   traveler ever and nobody after.
4. **Bookkeeping metrics are treated as player-facing.** Every metric "gets a HUD meter and a text
   line", and every applied effect prints itself. So a private flag shows up as a meter (which I
   switched off in `hud`) and probably as a printed line when it is set (which I cannot switch
   off). `visible: 'owner'` narrows who sees it; nothing says "nobody".
5. **Names I must know and cannot check.** `look: 'holiday'`, the `hud` module name `welcomed`,
   the cue key `travel`, the power names' effect, the action name `enter`: all are plain strings.
   A typo in any of them type-checks and does nothing.

## (c) Escapes

None. `ESCAPES.d.ts` holds only a comment.

Three things came close, and I am listing them because "none" could be read as "nothing is
missing":

- **The details page.** The assignment says the corner notice "opens a details page". The `hall`
  comment says "a notice lists server warnings". I took the list to be the page and wrote nothing.
  If the hall's notice is only a list, the game is missing a feature I could not have written:
  no key declares a page, and no rule can read server status even with `needs: ['server.status']`.
- **Choosing a Room.** "Joins, creates or spectates a Room" needs a choice when a Game has several
  Rooms. I assumed the door does it. The surface does not say.
- **Healing in the hall.** Not asked for by the assignment, so not an escape, but it fell out of
  the text play: see (e).

## (d) Unclear, surprising, two ways to say one thing, type errors

**Unclear**

- Whether the `cards` view shows the hall's doors. `cards` takes `things`, and the hall's doors
  are not in `things`; they are generated. I read "the same things as a flat grid" as "whatever
  the main world shows, doors included" and wrote `views: { phone: { kind: 'cards' } }` with no
  content. If `cards` shows only its own `things`, the phone view is empty.
- Whether other travelers are cards in that view, and so whether a phone player can trade.
- Whether `exchange` requires the two travelers to be near each other. The assignment says
  "standing together"; the feature's comment says only "two travelers offer, confirm and swap".
- How fit is judged in a swap: against the backpack before the outgoing items leave, or after.
  It decides whether a one-for-one swap between two full backpacks can ever succeed.
- What makes a Game *the* hub. `listed: false` is glossed "(the hub)" and `needs` "hub only", but
  neither says "travelers land here". With `plain` and `personalized` both installed, nothing I
  wrote says which one a traveler arrives in. I assume the Realm owner chooses, outside this file.
- Whether a guest's `scope: 'game'` flag survives between visits. If it does not, guests are
  welcomed every time.
- Whether `on.enter` runs when a traveler comes back from a Game or only on first arrival. I
  assumed every time, which is why the flag is needed.
- Where a decoration would stand in a hall. `ThingDef.at` is a place id or a map cell, and a hall
  has neither; "with neither `at` nor `count` it is not in the world yet". I wanted a tree for the
  holiday theme, could not say where it goes, and left the theme to `look`.

**Surprising**

- The hall's vitality answer is `na`, so a traveler warned about 0 health cannot heal in the hall.
- `fx.once` is per Room, not per traveler (see friction 3).
- A holiday theme is a second Game, not a setting. Being "on" in December is the Realm's business;
  a Game cannot read the date, which is right for rules and awkward for themes.

**Two ways to say one thing**

- A theme colour: `hud.accent`, `materials.<name>.tint`, and `look`. I used `look` for the art and
  `accent` for the HUD and could not tell whether `look` already covers the HUD.
- Greeting once: `fx.once(fx.say(…))` and a flag plus a rule. They look alike and differ in scope.
- Omitting a meter: `hud: { welcomed: false }` and `visible` on the metric. Neither hides the
  metric from its owner's text view.

**Type errors**

None, on any run. I expected trouble from `extend` inferring the new metric (`N`) from `metrics`
while typing `c.who.welcomed` in the same patch, and from `fx.set` with a boolean; both worked.

## (e) What I would change

1. **Let `hall` imply its powers**, or let the loader derive `needs` from the world kind and print
   it for the Realm owner to grant. The author has nothing to decide there.
2. **A first-visit hook as data.** For example a stock message key, `messages: { welcome: '…' }`,
   shown on a traveler's first entry to the Game; or an `fx.once` variant scoped per traveler.
   Either turns three declarations into one line and removes the bookkeeping flag.
3. **A metric that is nobody's business**: `visible: 'nobody'`, with no meter, no text line and no
   printed line when it changes.
4. **A vitality answer between `na` and `health`** for places like the hub: health is shown, items
   that confer vitality heal, and the "reaches 0 → eliminate" trigger is not in force. Without it
   the door's warning sends a traveler to be eliminated in order to stop being at 0 health.
5. **Say what `hall` exposes.** Either open it up (the doors as things a rule can target, an
   action raised on approach, the notice as a named HUD module, the Room picker as a named step),
   or state plainly that the hub is not customizable beyond presentation. Today the comment is
   the whole contract, and the assignment's "details page" and Room choice fall between its words.
6. **State the `cards` contract** for generated things (doors, travelers), and give a hall some
   way to place a thing (named spots such as `entrance` or `centre`).

## (f) Counts

- Rule functions in `plain.ts`: **0**. Lines inside them: **0**.
- Lines in `plain.ts` that answer one of the six core things: **0**. All six come from the `hall`
  row of the table. (`world: { kind: 'hall' }` is the line that brings them, if that counts: 1.)
- Lines in `personalized.ts` that restate something `plain.ts` already said: **0**.
- For reference: `personalized.ts` has 1 rule function with 4 lines inside it.
