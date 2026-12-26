# Hub — notes

## (a) Line counts

Non-blank, non-comment lines (a code line with a trailing comment counts as code).

| File | Lines |
|---|---|
| `plain.ts` | 93 |
| `personalized.ts` | 24 |

Where the 93 go: trading is about 50 (state types, three helpers, the panel, five actions, the
`exit` answer); the imports are 8; the shell, six core answers, scene and HUD are about 20; the
whole door-and-entry flow, which is the point of a hub, is about 12.

## (b) The five biggest sources of boilerplate or friction

1. **Trading is more than half the file and none of it is specific to a hub.** It is a two-party
   negotiation: open, change an offer, un-confirm on change, confirm, close, close on exit. That
   is the same shape as the standard turn manager: a small state machine everybody would write
   the same way. Written by hand it also carries subtle rules that are easy to get wrong (see 4).
   A built-in `exchange` piece would take `plain.ts` to about 45 lines.

2. **The six core answers cost six lines to say almost nothing.** Four of the hub's six are "no"
   or "the usual". The brief offers two answers (handle it, or not applicable) and no word for
   "the usual", so I invented `standard`. I also had to decide whether a handler *replaces* the
   built-in behaviour or *adds* to it; the personalized `enter` only works if it adds (otherwise
   the welcome message would stop travelers from spawning).

3. **Pure logic has no stated way to read anything outside its own Room state.** The hub needs
   the list of installed Games, why one failed, what entering would do to this traveler, whether
   two travelers stand together, a traveler's name, and server load. I invented a third handler
   argument, `world`, a read-only snapshot. Every hub feature except the trade bookkeeping goes
   through it, so it is carrying most of the design and the brief says nothing about it.

4. **What happens after a failed effect is not specified, and the trade depends on it.** The
   brief says the action is undone. It does not say who is told, or how. I assumed a default:
   everyone the action touched gets the reason. Without that default the hub would need a
   failure hook and its own messages. Two further hazards showed up in the same ten lines; both
   are in section (d).

5. **Private, per-traveler UI has no home.** Room state is one blob, and the HUD "binds to
   metrics and room state", but a trade panel must show two travelers their own trade and show
   nobody else anything, and the entry question is for one traveler only. I invented
   `panel(view(state, who))` and the `ask` effect. `ask` in particular hides a piece of
   framework-held state (a pending question per traveler) that the brief's "clients only show
   state" rule implies but never names.

Smaller ones: adding one tree to the hall meant restating the whole `scene` line; `timing:
"ticked"` is written only because people walk; nested immutable updates were ugly enough that I
invented `change(state, recipe)`.

## (c) Things I had to invent that the brief did not cover

- **`extend(game, changes)`**: the brief asks that only differences be stated, which needs a
  Game definition to be data that another file can build on, with stated merge rules.
- **Powers a Game must ask for (`needs`)**: reading the Game catalog, sending a traveler to
  another Game, reading server load. Ordinary Games should not get these silently.
- **`listed: false`**: otherwise the hub draws a door to itself.
- **A record of a Game that failed to load**: `failed` with a reason, and a best-known `name`.
  A Game whose manifest could not be parsed has no name; I assumed the folder name is used.
- **`realm.preview(game, traveler)`**: one function that returns the admission outcome and the
  warnings. The brief says triggers are data so a door can warn; it does not say who turns that
  data into sentences. I put it in the framework so every door in every hub warns the same way.
- **`ask`**: a yes/no question whose "yes" carries effects as data.
- **Typed action arguments (`nearbyTraveler`, `ownItem`) and `when` guards**: these are what let
  the framework build pickers, buttons, and the text command list with nothing written by hand.
- **Verbs a Game puts on any item**: "offer" is not an affordance of the item; it is the Game's
  verb applied to whatever you hold. The brief only describes item-side verbs.
- **Per-surface layouts (`views`)** and a `grid` layout that reuses the same door pieces.
- **Walk-then-act**: using or targeting something out of reach walks you there. Without it the
  phone grid and the text client cannot satisfy "standing together".
- **A `Theme` bundle**: the brief gives four separate styling mechanisms (look, materials, cues,
  HUD theming). One holiday theme touches all four.
- **Which Game a traveler lands in**: I treated it as the Realm's setting.
- **Proximity**: `near(a, b)` and a default reach. Nothing in the brief is spatial.

Left out on purpose, and each would need another invention:

- **Choosing among several live Rooms.** `travel` lets the destination's admission rules pick.
  A traveler who wants their friend's table rather than a new one needs options in the question.
- **A theme that turns itself on in December.** Pure logic cannot read the clock; the date would
  have to arrive in `world`. The sketch's theme is always on.
- **Walking away mid-trade.** Triggers are about metrics, not distance, so nothing can raise
  "they moved apart". The hub only checks `near` at the moment of confirming.
- **A stale question.** The warnings shown are from when the question was asked. If something
  changed before "yes", the traveler confirmed against old information. `travel` re-checks
  admission but not warnings.

## (d) Places where two ideas in the brief overlapped or pulled against each other

- **"Not applicable is harmless" against "all-or-nothing".** If Ash drops the pistol after
  offering it, moving it is arguably *not applicable* (the target has no such thing), which the
  brief calls harmless. Then Bo's bandage still moves and Ash gets it for nothing. An atomic
  swap needs "this effect must apply". I assumed `move(item, from, to)` *fails* when `from` no
  longer holds the item, which bends the brief's definition.
- **Effects applied as an ordered list against a swap.** If capacity is checked effect by
  effect, a swap between two full backpacks fails in either order even though the end state
  fits. I assumed capacity is judged once, after the whole list.
- **"Returns effects, as data" against "room state plus the function that updates it".** These
  read as two mechanisms. The trade needs its state change and its item moves to succeed or
  fail together, so I made the state change an effect and have no separate update function.
- **"Silence is a load error" against "a game that customizes nothing should be nearly empty".**
  The first forces six lines on every Game; the second wants zero.
- **"The hub is itself just a Game" against what the hub must do.** It reads the catalog, sees
  load failures, moves travelers between Games and reads server health. No other Game does any
  of that. It can stay a Game only if those are grantable powers.
- **"2D is the same 3D scene seen through a flat camera" against the phone grid.** A grid of
  placards is not the hall from above; it is a different layout of the same pieces with no
  positions. The text client is a third such layout. "Standing together" has no meaning in
  either.
- **Triggers ("when a metric meets a condition") against pre-entry warnings.** A useful warning
  also covers requirements and admission ("needs a phone each", "you would only spectate"),
  which are not metrics.
- **Vitality not applicable against showing health.** The hub says health does not matter here,
  which suggests hiding the health bar; but the hall is exactly where a traveler needs to see
  their health before choosing a door.
- **"Every shared thing works in every Game" against trade as a hub feature.** If trading is a
  shared thing it should work everywhere with no work by the Game, and the hub should not be
  writing it at all.
- **Cues, assets, materials and HUD themes** are four overlapping answers to "make it look and
  sound different".

## (e) What I would change in the model to make this game simpler

1. **Make the door to a Game a built-in piece.** `gameDoor(g)` would draw itself from the
   manifest, seal itself when the Game failed, and carry the whole preview, warn, confirm and
   travel flow. Any Game could then place a portal to another. The hub's own code for doors
   would be one line, and `approach` would disappear.
2. **Make a two-party exchange a built-in piece**, next to the turn manager. With 1 and 2 the
   plain hub is roughly: a name, the six answers, `hall(realm.games.map(gameDoor))`, a notice,
   `exchange()`. About 15 lines.
3. **Shrink the mandatory core.** Make vitality and resolve the two questions that must be
   answered; let enter, exit and acquire default to the usual behaviour, and derive "eliminated"
   from the other two. Or keep all six but define "the usual" as a first-class answer, and state
   that handlers add to the built-in behaviour.
4. **Name the read side.** State in the model that handlers get `(action, state, world)`, what
   `world` contains by default, and which parts need a granted power.
5. **One way to change things.** Room state changes are effects. Drop the separate "function
   that updates it", or say plainly how the two commit together.
6. **Define failure fully.** Who is told and with what words; whether a Game can react; a way to
   say "this effect must apply"; and that capacity is judged on the final state.
7. **Treat a scene as pieces plus a layout.** `hall(pieces)`, `grid(pieces)` and the text
   listing are three layouts of the same pieces. Then a phone view and the text client are the
   same idea, and per-surface views need no new concept. Pair it with walk-then-act so spatial
   rules still hold in layouts that have no space.
8. **A theme is one bundle** (look, materials, cues, HUD), addable to any Game without touching
   its scene, with a slot for decorations so a tree does not require restating the scene.
9. **Give state a per-traveler part** that only its owner sees and that is dropped when they
   exit. The trade's Sides, the pending question and the panel would all sit there, and the
   `exit` handler would not be needed.
