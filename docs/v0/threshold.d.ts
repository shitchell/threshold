// threshold.d.ts — the v0 build contract: the authoring surface of Threshold.
// Everything a game author can see, and what the package `threshold` must export. Nothing here is built yet.
// It is docs/sketches/round-2/threshold.v2.d.ts plus the decisions in docs/v0/ARCHITECTURE.md ("Decisions on open
// items"). Changes are marked `v0:`; `diff docs/sketches/round-2/threshold.v2.d.ts docs/v0/threshold.d.ts` shows
// every one. Marks reading `v2:` are round 2's and are kept as its record.
// v0: three changes touch a type — the world kind `cards` is now `placards`; `Names` and `Id` are new; seven fields
// that name a library item, piece or camera rig take an `Id`. Everything else marked `v0:` states a rule in a comment.
// v0: the contract is wider than the first build. A Game that uses a piece v0 does not build yet (for example the
// `first-person` and `arena` kinds, `deck()`, `teams`, `bestOf`) is refused by the loader, which names the piece.
// ARCHITECTURE.md, "What v0 does not build", has the list.
//
// How to read it
// - A Game is ONE plain object passed to game() and exported as the file's default. Write only what differs from
//   the defaults: a Game that customizes nothing is a spine, its content, and the rules that are its own.
// - A SPINE (`world`, `rounds`, `turns` — at least one) brings drawing, camera, controls, HUD, the text client's
//   view and commands, the actions it raises, and the six core answers (the table above `Core`).
// - v2: What a spine DOES BY ITSELF is written at the spine: at each world kind, each step kind and at `Turns`. A rule
//   in `on` always ADDS to that and never replaces it, so a Game writes a rule only for what is its own.
// - Almost everything is plain data. The only code is a RULE: a pure function, one context in, a list of effects
//   out. No I/O, no clock, no dice — the server rolls (`draw`, Loot, deck) and stamps time (`left`).
// - A value per traveler is a METRIC. A value per Room is `state`. Every change to either is an effect.
// - Health amounts are in the Game's OWN units: with a ceiling of 3, fx.hurt(who, 1) is one heart, and zero is zero.
// - v0: An amount is never rounded. A pistol's 30 against a ceiling of 1 takes 0.3 of the one heart, and the traveler
//   is not out until health is exactly zero. Only a display rounds, and it never shows a value above zero as zero.
//   A Game that wants every hit to cost a whole heart says so in `interpret`.
// - Durations and physical quantities are strings that carry their unit: '20s', '10min', '25kg', '40L', '1000m'.
// - Art, audio and cue files are found by folder beside the game file. Nothing here lists a file.
// - There is nothing to write for the text client: its view and its commands come from what you declare.
// - v2: A printed line goes to whoever may see what it changed: a change to a `visible: 'owner'` metric prints to its
//   owner only, a card drawn into a hidden hand prints its face to the holder and "draws a card" to the rest, and a
//   sealed answer prints at the reveal. fx.say goes where you send it.
// - v0: An `ask` or `poll` step is SEALED. What the step itself changes about a traveler (its `costs`, and whatever
//   its `answer`, `right`, `wrong` and `pick` rules do to that traveler's metrics) happens at once and is shown at once
//   to that traveler only; everyone else, and the stage, see it when the step ends. So a score earned by a right pick
//   does not move the public scoreboard before the reveal.
// - v0: The PUBLIC VIEW (what the stage shows) is a setting of each surface, not of the Room. Any surface may show it;
//   a text client always gets it; the stage shows nothing else. A Game writes nothing for this.
// - A helper written outside game() names its types itself: (c: Ctx<MyState, typeof myMetrics>) => …

declare module 'threshold' {
  // ── Entry points ───────────────────────────────────────────────────────────────────────────

  /** Define a Game. Its id is its folder name. A Game the loader refuses is shown to players in the hub, with the reason. */
  export function game<S = {}, M extends Metrics = {}>(
    def: GameDef<S, M> & { metrics?: { health?: never; height?: never }; hud?: { [K in keyof NoInfer<M>]?: Module } },
  ): Game<S, M>

  /** A variant: the base plus a patch of the same shape (a theme is just a patch). Objects merge by key; scalars, arrays and functions replace. v2: a patch may add Room state of its own (`state: { suit: '' }`) the way it adds metrics. */
  export function extend<S, M, T = {}, N extends Metrics = {}>(
    base: Game<S, M>,
    // The state a patch's rules see is the base's plus what the patch adds. (The conditional keeps the base's keys checked
    // while T is still being worked out, which is when a rule written without its context — `() => …` — is checked.)
    patch: Patch<GameDef<[NoInfer<T>] extends [never] ? S : S & NoInfer<T>, NoInfer<M> & N>> & {
      state?: T & { [K in keyof T & keyof S]?: T[K] extends Patch<S[K]> ? unknown : never }  // new keys are added; a key the base has keeps its type
      metrics?: N & { health?: never; height?: never }
      hud?: { [K in keyof (NoInfer<M> & NoInfer<N>)]?: Module }
    },
  ): Game<S & T, M & N>

  /** A loadable Game: what game() and extend() return. */
  export interface Game<S, M> { readonly def: GameDef<S, M> }

  /** The shape of an extend() patch: every key optional, at any depth. Where a rule goes, `{ also: rule }` keeps the base's rule and appends this one's effects. */
  export type Patch<T> =
    T extends Rule<any, any> ? T | { also: T }
    : T extends ((...args: never[]) => unknown) | readonly unknown[] ? T
    : T extends object ? { [K in keyof T]?: Patch<T[K]> }
    : T

  // ── Names the shared libraries define ──────────────────────────────────────────────────────

  /**
   * v0: The names the installed shared libraries define, by family: `item`, `piece`, `rig`. Empty here. The tool
   * `threshold names` writes threshold.names.d.ts beside a server's games, which fills it in by declaration merging
   * (`interface Names { item: 'apple' | 'pistol'; piece: 'floor' | 'card' }`), and then a misspelt id is a type error.
   * Without that file every family is any string. Either way the loader checks every name: one that changes a rule or
   * state and resolves to nothing refuses the Game; one that only changes presentation (a cue, a sound, a look, a
   * style) falls back to the default and is a warning.
   */
  export interface Names {}

  /** v0: One family of library names: the generated list when there is one, otherwise any string. */
  export type Id<F extends string> = F extends keyof Names ? Names[F] : string

  // ── The one object a Game writes ───────────────────────────────────────────────────────────

  /** A Game's definition. S is the type of `state` and M the `metrics` map; both are inferred. Every key is optional. */
  export interface GameDef<S, M> {
    // Manifest
    name?: string                                    // door label; default: the folder name
    blurb?: string                                   // one sentence for the door and for `help`
    players?: number | readonly [min: number, max: number]  // one number = that many seats, and the rest watch; default [1, 8]. v2: past the maximum, an arrival watches.
    teams?: number | Teams                           // auto-balanced sides: how many, or options. v2: written at all, it means two sides unless `count` says otherwise.
    room?: RoomOpts                                  // v2: a named type, so it can be added to
    needs?: ('realm.games' | 'travel' | 'server.status')[]  // hub only: powers the Realm owner must grant
    listed?: boolean                                 // false = no door of its own (the hub)

    // Spine — at least one
    world?: World                                    // a space with bodies in it
    rounds?: Rounds<S, M>                            // everyone acts at once against a clock, step by step
    turns?: 'alternate' | Turns                      // one seat acts at a time, in seat order; 'alternate' = every default. v2: options are a named type (below)

    // State
    state?: S                                        // per Room; the initial value fixes its type. A state piece (board, deck) draws and prints itself.
    metrics?: M                                      // per traveler; read as who.<name>; each gets a HUD meter and a text line; owned by this Game as <game>:<name>

    // Rules
    actions?: Record<string, Action<S, M>>           // what a player may do beyond what the spine offers. Only these, and the spine's own inputs, can come from a surface.
    on?: Record<string, Rule<S, M> | Record<string, Rule<S, M>>>  // what a raised action means — see "Actions a rule can answer" below
    interpret?: Record<string, Meaning<S, M>>        // what a carried item's conferral means here, keyed by what it confers (damage, vitality, influence…)
    refuse?: Record<string, string>                  // verb, tag or item id → the message; checked before `interpret`. The inventory itself is never hidden.
    free?: string[]                                  // v2: verbs, tags or item ids whose use spends nothing of the real item here (paint, not bullets). The verb keeps its aim, its cue and its meaning; the door says "costs nothing here". v0: settled — without it a use costs what it costs everywhere. Costs are real unless a Game waives them.
    conditions?: Record<string, boolean | Condition<M>>  // see `Condition` below
    triggers?: (Test<M> & { raise: string })[]       // when a traveler's metric meets the test, raise an action about them. Data, so the door can warn before entry. v2: checked on entry too. v0: it fires when the test BECOMES true (and on entry if it already is), not again on every action while it stays true.
    items?: { lend?: Id<'item'>[]; prize?: Id<'item'> }  // item ids: a loaner for anyone who lacks one; a prize for the winners. v2: a loaner is ready to use and goes back when its holder leaves or the Room ends; the prize is one for each winner. v0: an `Id` — see `Names`.
    features?: 'exchange'[]                          // shared behaviours switched on here. exchange: two travelers offer, confirm and swap, all-or-nothing. v0: the two must be within reach of each other by the world kind's own rule (the same place; walked up to); in a kind with no space everyone is.

    // The six core answers — the spine gives them; write one only to differ
    core?: Core<S, M>

    // Presentation — none of it changes a rule
    look?: string | readonly string[]                // preferred asset flavors, in order ('8-bit'); each asset falls back to the default
    hud?: Hud                                        // v2: checked — the stock modules here, and one module per metric of this Game (added by game() and extend())
    cues?: Record<string, string | Cue>              // the action or effect it plays on (wrong, jump, hurt, shoot, resolve, travel…) → a sound name, or a Cue. v2: or a name of your own, played with fx.cue.
    materials?: Record<string, { from?: string; look?: string; tint?: string }>  // re-mix a material: reacts like `from` (default: itself), looks like `look`
    pieces?: Record<string, Record<string, unknown>> // piece kind → style options (card: { corners: 'round', font: 'marker', back: 'tartan' })
    messages?: Partial<Messages>                     // v2: a closed list. Stock message → your wording
    camera?: Id<'rig'>                               // a named rig ('orbit'); the default comes from the spine. v0: an `Id` — see `Names`.
    views?: Partial<Record<'stage' | 'phone' | 'desktop', World>>  // another layout of the same things for one kind of surface. The stage is the Room's shared screen: public state only. v0: whether a traveler's own surface shows the public view as well is that surface's setting; a text client always does.
  }

  /** v2: Sides. `friendlyFire` (default true): when false, a conferral aimed at a teammate is refused before any meaning — stock or a rule of yours — runs. Outcomes are reported per team. */
  export interface Teams { count?: number; friendlyFire?: boolean }

  /** v2: How a Game's Rooms behave. Every Room has a short join code and a link: the stage shows the code while the lobby waits, and a surface joins by code, by link or through the Game's door. */
  export interface RoomOpts {
    keep?: 'until-empty' | 'until-resolved' | 'forever'  // how long a Room lives; the default follows the spine
    many?: boolean                                   // several Rooms at once (tables), or one that everyone joins; the default follows the spine
    judge?: 'arrival' | 'tick-start'                 // judge actions in arrival order (default), or all of a tick against the state at its start. v0: 'tick-start' changes what each rule SEES, never what is true: effects still apply in order, so one coin still goes to one traveler (the second fx.take is not applicable), and follow-ons run after all of the tick's actions. v0: actions the world itself raises within one tick (two touches) are taken in seat order, starting one seat further on each tick.
  }

  /**
   * v2: Turn-taking. Seats act one after another in seat order (with two seats: alternately). Only the seat on turn may act,
   * and ONE accepted act ends the turn: an action of the Game's, or the use of an item that has a meaning here (so a
   * shot costs the turn). Looking, reading the inventory and help are free. Raises `start` when play begins.
   */
  export interface Turns {
    lasts?: Duration                                 // a clock on each turn
    onTimeout?: 'pass' | 'forfeit' | (string & {})   // when it runs out. 'pass' (default): the turn is lost. 'forfeit': the MATCH is lost, as with core.exit. Any other word names one of `actions`, done for the seat (it must need no target).
    away?: 'pass' | 'wait' | 'forfeit' | (string & {})  // a seat still disconnected after the stock grace, each time its turn comes. 'pass' (default): skipped, keeping seat, hand and score. 'wait': the table waits. 'forfeit': as an exit. Any other word: that action, done for it.
  }

  /**
   * v2: A condition's standing in this Game. A carried condition (poisoned) is dormant here unless listed: `true` honours it,
   * `false` refuses it even if the Realm switches it on, and an object honours it with these options.
   */
  export interface Condition<M> {
    endsOn?: string                                  // the action that ends it here, when it is about its holder ('eliminate', an item verb such as 'consume', or one of `actions`)
    while?: Test<M>                                  // makes a LOCAL condition: held while the test is true, never carried out
    pace?: Duration | 'action' | 'turn' | 'round'    // how fast its clock runs here (it never runs where the condition is dormant); default: the spine's ('action' in a text world)
    confers?: Record<string, number>                 // v2: what each tick of its clock confers on its holder, in this Game's units and read through `interpret` like an item's ({ damage: 1 } = one heart a tick). Default for a carried condition: its own, translated.
  }

  // Actions a rule can answer in `on`. A value is a rule, or a table of rules keyed by the id, kind or zone (v2) of the
  // thing the action happened to: what was touched (touch: { coin: … }), who was eliminated (eliminate: { traveler: …, troll: … }).
  //   - what the spine raises: listed at each world kind and step kind, with what the spine already does about it
  //   - v2: `start`, once, when play begins; under `rounds`, `round` when each round begins.
  //     v0: play begins when the lobby starts; under `turns`, when the `players` minimum of seats is taken; in a
  //     drop-in world, when the first traveler enters.
  //   - the core moments: enter, exit, eliminate, acquire, resolve
  //   - whatever a trigger or fx.raise names
  // A rule here ADDS to the stock behaviour — the spine's own, a thing's `confers`, the answer chosen in `core`. It
  // never replaces it (a traveler is still placed, still leaves, still respawns; a touched coin is still picked up).

  // What each spine answers, so that you write nothing. WRITE IT = the loader refuses the Game until `core` says it.
  //   spine              enter                          exit     eliminate  acquire    vitality  resolve              Room kept
  //   rounds             lobby; latecomers watch, then  leave    na *       na         na        by-score, or the     until empty
  //                      join at the next round                                                  bestOf winner
  //   turns              seat                           forfeit  na         na         na        WRITE IT             until empty
  //   side-view, arena   lobby, then at spawn (v2: a    leave    respawn    inventory  WRITE IT  WRITE IT             until empty
  //                      late arrival drops in there)
  //   first-person       anytime, where you last stood  leave    respawn    inventory  WRITE IT  na                   forever
  //   text               anytime, at `start`            leave    leave      inventory  WRITE IT  when a rule returns  until empty
  //                                                                                              fx.resolve
  //   hall, placards     anytime                        leave    na         inventory  na        na                   forever
  //   a world + rounds   rounds answers enter, eliminate ('out-until-next-round') and resolve; the world answers the rest
  //   v2: * `rounds` alone with vitality written: eliminate is 'spectate'.
  //   v2: Whatever the spine, a traveler who comes back to a Room that is still kept is put back as they left it: where
  //       they stood, with the borrowed health, the Room metrics and the Room-only things they had.
  //   v0: A lobby starts when the `players` minimum is in and any traveler in it says start, and by itself when the
  //       maximum is in. Nobody hosts.
  //   v0: A rematch keeps the Room, its join code, its seats and its watchers, and puts back everything the Room owns:
  //       scores, `room` metrics, state and the world. Under `turns` the seat order moves on by one, so the first move
  //       passes round. Inventories and metrics of wider scope are not the Room's and are left alone.

  /** The six answers every Game gives. All data, so the loader prints the six and the door shows them. Rules for these moments go in `on`. */
  export interface Core<S, M> {
    enter?: 'lobby' | 'seat' | 'anytime' | 'watch'   // wait for the `players` minimum · take a free seat, else watch · drop in · watch only
    exit?: 'leave' | 'forfeit'                       // walk out with what you carry · leaving gives up the match. v2: the leaver is out and ranked last; the others play on, and a seat left alone wins.
    eliminate?: 'na' | 'spectate' | 'respawn' | 'out-until-next-round' | 'leave'  // 'leave' sends them back to the hub. Respawn refills borrowed health; with real health, on.eliminate says what they wake with. v0: a Game whose respawn would leave a traveler at zero real health is refused by the loader.
    acquire?: 'na' | 'inventory' | { limit: `${number}kg` | `${number}L` }  // into the traveler's real inventory; `limit` caps all they carry here, by mass or by volume
    vitality?: 'na' | 'health' | { ceiling?: number; mode?: 'real' | 'borrowed' }  // see "Vitality" below
    // v2: the data form's outcome defaults to what its test says: `anyone` → whoever met it wins and the rest are ranked by
    // score; `everyone` / `everyoneAt` → everyone wins. A function is asked after every applied action, with the state
    // that action left and `who` = whoever acted; prefer the data form, which the door can print.
    resolve?: 'na' | 'by-score' | { when: When<M>; outcome?: Outcome } | ((c: Ctx<S, M>) => Outcome | Falsy)
  }

  // Vitality. 'health' = health matters here, on a scale of 100; `ceiling` gives the Game its own scale (3 hearts). With
  // either, "health reaches 0 → eliminate" is in force. v2: `ceiling` is a RULE — it changes what every written amount means; to only SHOW
  // health in steps, use hud.health.steps.
  // mode 'real': the traveler's one real health — what happens here follows them out. mode 'borrowed': everyone starts at
  // the ceiling, items still heal, and nothing is written back. Default: real if the Room is kept forever, else borrowed.

  // ── What a rule is ─────────────────────────────────────────────────────────────────────────

  /** A rule: pure, context in, effects out. Falsy entries are dropped, so `cond && fx.say(…)` works. v2: it sees the Room as it was BEFORE its own effects; to act on what they left, fx.raise a follow-on. */
  export type Rule<S, M> = (c: Ctx<S, M>) => (Effect<S> | Falsy)[]

  /** What a rule may return in place of an effect to mean "nothing". */
  export type Falsy = false | 0 | '' | null | undefined

  /** Everything a rule may read. What an action does not carry reads as a thing of kind 'nothing', as 0 or as '' — never undefined. */
  export interface Ctx<S, M> {
    who: Thing<M>            // whoever the action is about: the one who acted, entered, was eliminated (a traveler, or a creature). v2: when a thing confers (spikes, a pad, a bite): that thing. For a tick of a condition: its holder.
    target: Thing<M>         // what was picked, touched or aimed at (a miss: 'nothing'). For a use with no aim, such as eating, the user. v2: when a thing or a condition confers: whoever touched it, or holds it — so stock 'hurt' lands on them.
    item: Thing<M>           // the item being used; 'nothing' outside an item use
    amount: number           // the number the action carries, already in this Game's units: what the item confers, the votes an answer got. v2: where vitality is 'na', on the shared scale of 100.
    choice: string           // v2: the word picked for the action's `choose`; '' when it asked for none
    state: S                 // Room state, read-only
    round: number            // under `rounds`: the current round, counted from 0
    step: string             // v2: under `rounds`: the id of the running step; '' in the lobby and between rounds
    entry: unknown           // under `rounds`: this round's entry from `each`
    left: number             // seconds left on the running step or turn clock when the action arrived (Infinity with no clock). v0: for a traveler on a text surface the clock starts late by the Realm's text allowance (a setting, default 10s), so `left` reads full for that long.
    world: WorldView<M>      // the read side of the Room
  }

  /** Anything a rule can point at: a traveler, a creature, a piece of the world, a board cell, an item. What a thing lacks reads as 0 or false, and an effect on it ends "not applicable" — harmless. Compare things with ===. */
  export type Thing<M = {}> = Basics<M> & { readonly [K in keyof M]: M[K] extends Metric<infer V> ? V : never }

  /** The fields every Thing has; the Game's own metrics are read beside them (who.guesses). */
  export interface Basics<M> {
    readonly id: string
    readonly kind: string            // 'traveler', 'nothing', or what it is: 'coin', 'spikes', 'zombie', 'cell', 'card', 'place'…
    readonly name: string
    readonly team?: string
    readonly opponent: Thing<M>      // the other seat in a two-seat Game; otherwise the next seat in turn order
    readonly health: number          // built in; in this Game's units
    readonly height: number          // built in; metres, shown to each viewer in their own units
    readonly score: number           // every Room keeps one per traveler; 'by-score' ranks on it
    readonly contents: Thing<M>[]    // v2: what it holds or carries right now: a container's items, a traveler's inventory with any Room-only things; empty for anything else
    is(tag: string): boolean         // a tag of the thing, of its item definition or of its material: is('weapon'), is('glass')
  }

  /** The read side of the Room, as c.world. */
  export interface WorldView<M> {
    readonly travelers: Thing<M>[]                   // everyone playing in this Room, in seat order (not those watching)
    things(kind?: string): Thing<M>[]                // the things in the world, or those with this id or kind (v2: or zone)
  }

  /**
   * Something a player may do. Its key is the control's label and the text command; it is listed only when possible.
   * v0: "possible" is decided by a DRY RUN: the server runs the action against the present state without applying it and
   * lists the command only if it would be accepted. A rule must therefore be pure; sent anyway, the command is refused
   * with its reason.
   */
  export interface Action<S, M> {
    target?: string | ((c: Ctx<S, M>) => Thing[])    // legal targets: the id or kind of a thing within reach ('troll', 'traveler'), or a list. Drives taps, highlights, refusal and the command. v2: targets inside a hidden hand are shown to its holder only.
    choose?: readonly string[] | ((c: Ctx<S, M>) => readonly string[])  // v2: a second pick that completes the act, asked after the target: the words to pick one of (an empty list asks nothing). Read as c.choice. Text: `play 8H spades`.
    holding?: string                                 // an item or Room-only thing the actor must carry
    when?: (c: Ctx<S, M>) => boolean                 // hidden, and refused if sent, while false
    refusal?: string                                 // v2: your wording when it is sent without its target, its `holding` or its `when`; default: a stock message built from names
    do: Rule<S, M>
  }

  /**
   * What a conferral means here: a stock word, a rule (c.item, c.amount and c.target are set), or either with its own
   * targets and use limit. v2: `once` is per traveler; `{ also: rule }` keeps the unasked meaning and appends the rule's effects.
   */
  export type Meaning<S, M> =
    | Stock
    | Rule<S, M>
    | { do: Stock | Rule<S, M>; target?: Action<S, M>['target']; once?: 'step' | 'round' | 'room' }
    | { also: Rule<S, M>; target?: Action<S, M>['target']; once?: 'step' | 'round' | 'room' }

  /**
   * Stock meanings. hurt / heal: the target, by the amount. eliminate: put the target out. weigh: weigh the user's pick
   * in the current poll by the amount. v2: strike is new — a blow on the target, whose material decides (glass shatters);
   * eliminate acts on a traveler or a creature and leaves anything else alone; weigh multiplies, once per poll.
   */
  export type Stock = 'hurt' | 'heal' | 'eliminate' | 'strike' | 'weigh'

  // v2 (restated to match ruling R3): unasked, in EVERY Game, `damage` aimed at a thing that has health hurts it, and
  // aimed at a thing that has none (a card, a crate, a stone) is a blow whose outcome the thing's material decides.
  // Aimed at a traveler where vitality is 'na' it does nothing. `vitality` heals wherever health applies. A conferral
  // named after a condition this Game honours afflicts it. Where nothing gives a use a meaning, or `refuse` names it, the
  // player sees a can't-use message — yours from `refuse`, else the item's own, else messages.cantUse — and the item is
  // not spent. The verb owns its mechanics (consume uses the item up; shoot spends a round and picks the aimed target)
  // unless `free` waives the cost; `interpret` only says what the conferred number means, and replaces the unasked meaning.
  // v0: The door says what each carried item means here: a stock word in words ("heals 20 health"), a rule by a dry run
  // of it ("for example: guesses +1"), and "costs nothing here" for a `free` verb. An item use that a dry run shows
  // would apply nothing is not listed as a command.

  /** A test on one traveler's metric — data, so the door and the text client can print it. */
  export interface Test<M> { metric: NoInfer<Name<M>>; atMost?: number; atLeast?: number; is?: boolean }

  /** A named predicate over the whole Room, checked after every applied action. `everyoneAt` names a zone or place. */
  export type When<M> = { everyone: Test<M> } | { anyone: Test<M> } | { everyoneAt: string }

  /** How a Room ended. `because` is printed with the result; `at` is where it was decided (the winning line), for the result cue. v2: an entry of `ranks` may be a list — those travelers share the place. */
  export interface Outcome { winner?: Thing; winners?: 'everyone' | 'nobody' | Thing[]; ranks?: (Thing | Thing[])[]; because?: string; at?: Thing[] }

  /** A metric's name: one of the Game's own, or a built-in. */
  export type Name<M> = (keyof M & string) | 'health' | 'height' | 'score'

  /** A length of time: '20s', '10min', '1h', '1d'. */
  export type Duration = `${number}${'s' | 'min' | 'h' | 'd'}`

  // ── Rounds and steps ───────────────────────────────────────────────────────────────────────

  /**
   * Runs its steps in order, once per round. Owns the round counter, per-round renewals, the late-join boundary and the
   * clocks. Public state shows on the stage; each traveler answers on their own surface.
   * v2: At each new round it resets `renew` metrics, clears marks, brings back whoever was out and, in a world, puts
   * everyone back at spawn (their team's base); then it raises `round`.
   */
  export interface Rounds<S, M> {
    count?: number                                   // how many rounds; default: one per entry of `each`. v2: with `bestOf`, as many as it takes; with neither, 1.
    each?: readonly Entry[] | { draw: readonly Entry[] }  // one entry per round, in order — or drawn by the server, without repeats. Steps read their unset options from it.
    bestOf?: number                                  // rounds are won, not scored: the first side to win most of this many wins
    wonBy?: 'last-standing' | 'last-team-standing'   // how one round is won
    lasts?: Duration                                 // a clock on the whole round
    onTimeout?: 'most-standing' | 'draw'             // v2: the round's clock runs out with `wonBy` undecided. 'most-standing' (default): the side with more still in wins it, and a tie is a draw. 'draw': nobody wins it. A drawn round does not count towards `bestOf` and is played again.
    steps?: Record<string, Step<S, M>>               // run in order; the key is the step's id and its default label
  }

  /** What one round is about: a question, or a question with its choices and the index of the right one. Other keys are yours (read c.entry). */
  export type Entry = string | { question?: string; choices?: readonly string[]; right?: number; [more: string]: unknown }

  /** One step of a round: one of the kinds in Steps, plus the options every step takes. */
  export type Step<S, M> = Steps<M>[keyof Steps<M>] & {
    label?: string                                   // shown, and used as the text command, in place of the key
    lasts?: Duration                                 // the step's clock; the step also ends when nobody can still act. v2: no default — with no clock a step waits for everyone. v0: "can still act" counts the step's own act only — an item that would buy another pick does not hold the step open, so use it while the step is.
    until?: When<M>                                  // ends early when true
    on?: Record<string, Rule<S, M>>                  // what the actions this step raises mean. v0: a rule here answers only while this step runs; the same key in the Game's `on` answers in every step. Written in both, both run, the step's first.
    interpret?: Record<string, Meaning<S, M>>        // item meanings that hold only while this step runs. v2: for everyone in play, whether or not they can still pick; outside the step the use gets the stock can't-use message and the item is kept.
  }

  /** The step kinds, by `kind`. */
  export interface Steps<M> {
    // Nothing built in: it waits for `lasts` or `until`, and `on` answers whatever is raised meanwhile.
    bare: { kind?: undefined }
    // Everyone answers in private, on their own surface. Answers stay sealed until a reveal. Raises `answer` (who = the author).
    // v0: a sealed step — see "SEALED" in the header.
    // v2: a rejected author may try again while the clock runs.
    ask: {
      kind: 'ask'
      question?: string | { draw: readonly string[] }  // default: the round's entry
      accept?: (text: string) => true | string       // checked before an answer is sealed; a string rejects it, with that message, to its author only
    }
    // Everyone picks one choice. v2: each choice is drawn as a card — a Thing of kind 'card' (id 'A', 'B'…, name = its
    // text) — so an item can be aimed at one. A card that is destroyed is out: it cannot be picked for the rest of the
    // round, and picks already on it stand.
    // With `right` it raises `right` or `wrong` at the moment of the pick (who = the picker, c.left = the clock then),
    // and tells the picker alone, with the cue of that name. v2: a right pick finishes that picker for the step.
    // Without `right` it raises `pick` (who = the picker, target = the author of the choice, amount = the pick's weight).
    // v0: a sealed step — see "SEALED" in the header: who picked what, and what a pick did to the picker's metrics, show
    // to everyone else when the step ends.
    poll: {
      kind: 'poll'
      question?: string                              // default: the round's entry
      choices?: readonly string[] | string           // the choices — or the id of an earlier `ask` step, whose sealed answers they are (shuffled, unsigned)
      right?: number                                 // index of the right choice
      notOwn?: boolean                               // nobody may pick their own answer
      costs?: NoInfer<Name<M>>                       // a metric spent per pick: with none left the pick is refused, and the step ends when nobody can pick. v2: while it lasts a traveler may pick again, never the same card twice.
      of?: string                                    // material of the choice cards ('glass')
      audience?: number                              // weight of a watcher's pick; default 0: watchers do not vote
    }
    // Shows the round's sealed answers and picks, and the right choice, on the stage and as text.
    // Raises `shown` once per answer (who = its author, amount = the weight of the picks it got).
    // v2: it paces itself — one beat per answer, the `shown` cue playing on each — unless `lasts` is given.
    reveal: { kind: 'reveal' }
  }

  // ── Worlds ─────────────────────────────────────────────────────────────────────────────────

  /**
   * A world: content as data. Its kind owns space, bodies, camera, controls, the text layout and its verbs (go to a named thing, aim by name), and the actions it raises for `on`.
   * v0: `go to` steers the body with the same inputs a controller sends. It jumps gaps and avoids every hazard it can;
   * it stops short of one it cannot avoid and says which. A named shot is resolved exactly like a pointed one, so cover,
   * range and a moving target can make it miss. Any surface may send these verbs, not only a text client.
   */
  export type World = Worlds[keyof Worlds]

  /** The world kinds, by `kind`. Each takes `things`: id → ThingDef. A real-time kind is ticked without your saying so. */
  export interface Worlds {
    // Run and jump, seen from the side. Raises touch (v2: once, as contact begins), bonk (a head hits a thing from
    // below) and fall (left the map).
    // v2: what it does by itself — a touched thing confers what it `confers`; a touched `item` is picked up (fx.take:
    // of two travelers reaching one coin in one tick, one gets it and the other gets nothing, silently); a bonk is a
    // blow (fx.strike) on the thing; a fall eliminates. A traveler who touches a thing zoned 'checkpoint' respawns
    // there from then on, each traveler by their own last one, else at 'spawn'.
    // v2: a thing made from the legend has the kind its `piece` or `item` names, else its `zone`, else its character;
    // its id is that kind and a number in reading order ('coin-3').
    'side-view': {
      kind: 'side-view'
      map: readonly string[]                         // rows of characters; a character not in the legend is empty space. v2: rows may differ in length.
      legend: Record<string, Id<'piece'> | ThingDef>  // character → a library piece by name ('floor'), or a ThingDef. v0: an `Id` — see `Names`.
      things?: Record<string, ThingDef>              // more things, each placed with `at: [col, row]`
      avatar?: { airJumps?: number }
    }
    // An open 3D world seen through the traveler's eyes. Raises touch; an item use arrives with the aimed thing as its target.
    // v2: a creature (a thing with `health` and `confers`) comes for travelers and confers on contact.
    'first-person': {
      kind: 'first-person'
      size: `${number}m`                             // edge of the square world
      things?: Record<string, ThingDef>              // with `count` and no `at`: scattered once, from the Room's seed
    }
    // A library layout with team bases and named cover. Raises what first-person raises.
    arena: { kind: 'arena'; layout?: string; things?: Record<string, ThingDef> }
    // A world of pure text: look, go, examine, take, drop, inventory. Raises arrive (target = the place), take and
    // drop. v2: each is raised after the move has happened; within reach = in the same place.
    // v2: a creature (a thing with `health` and `confers`) answers each act a traveler makes in its place — a blow, an
    // item use, taking, dropping, leaving — with a blow of its own on that traveler. Looking and examining are free.
    // v0: the creature's health is one value shared by everyone fighting it; each traveler takes blows only for their
    // own acts, and nobody waits for anybody. A creature eliminated by an act does not answer it.
    text: {
      kind: 'text'
      start: string                                  // place id
      places: Record<string, { text: string; exits?: Record<string, string> }>  // exits: direction → place id
      things?: Record<string, ThingDef>              // each placed with `at: <place id>`
    }
    // A walkable room with a door for every listed Game (or for each id in `doors`). A door previews the entry, warns,
    // confirms and travels. A Game that failed to load gets a sealed door that says why, and a notice lists server warnings.
    // v2: where a Game has several Rooms the door lets the traveler join one, start one or watch; the notice sits in a
    // corner and opens the list.
    // v0: where two hubs are installed, the Realm's `hub` setting says which one a traveler lands in.
    hall: { kind: 'hall'; doors?: string[]; things?: Record<string, ThingDef> }
    // The same things as a flat grid of placards; tapping one is walking up to the thing. Meant for `views`.
    // v2: it shows whatever the main world shows (a hall's doors and travelers included) and its own `things`.
    // v0: renamed from `cards`, which both card-game authors read as playing cards. For those see deck().
    placards: { kind: 'placards'; things?: Record<string, ThingDef> }
  }

  /** One thing in a world: a piece, an item lying there, a creature, a spot. Its key is its id — and its kind, unless `piece` or `item` names one. v2: a key that is a library piece's name (chest, zombie) is that piece, so `piece` need not repeat it. */
  export interface ThingDef {
    piece?: Id<'piece'>                              // a library piece: floor, block, spikes, flag, door, crate, card, house, chest, zombie… v2: it brings its own look, health and conferral; write those only to differ. v0: an `Id` — see `Names`.
    of?: string                                      // material: the piece inherits its look and its reactions (glass shatters, wood burns)
    item?: Id<'item'>                                // a real shared item, by id, created here once per Room (the door counts it). Taking it moves it into the taker's real inventory. v0: an `Id` — see `Names`.
    zone?: string                                    // names the spot for rules and predicates: 'spawn', 'checkpoint', 'exit'
    at?: string | readonly [col: number, row: number]  // where it starts: a place id, or a map cell. With neither `at` nor `count` it is not in the world yet.
    text?: string                                    // what look / examine prints
    take?: boolean                                   // a Room-only thing that can be carried here; it never leaves the Room. v2: when its carrier leaves or is eliminated it drops where they stood.
    health?: number                                  // makes it a creature or a breakable: hurt, healed and eliminated like a traveler (this Game's units)
    confers?: Record<string, number>                 // what touching it, or being hit by it, confers — read through `interpret` like an item's (spikes: { damage: 1 }). v2: on whoever touched it, in this Game's units.
    count?: number                                   // how many
    holds?: Loot                                     // a container: what it holds
    drops?: Loot                                     // left in a pile where it is eliminated
    every?: Duration                                 // it comes back, or refills, after this long
  }

  /** Randomness as data: the server rolls. `roll` = how many draws (a number, or [min, max]); `of` = item id → weight. Only declared data such as this, `item`, `lend` and `prize` can create a real item. v0: the Realm caps how many real items one traveler may take from one Game's declared stock in a day (a setting; loaners are not counted). v0: `of` is keyed by `Id<'item'>` — see `Names`. */
  export interface Loot { roll: number | readonly number[]; of: { [K in Id<'item'>]?: number } }

  // ── Metrics ────────────────────────────────────────────────────────────────────────────────

  /** A per-traveler value whose kind fixes what may be done to it. Made by int(), budget() or flag(). */
  export interface Metric<V = unknown> { readonly opts: MetricOpts<V> }

  /** The `metrics` map: name → metric. `health` and `height` are built in: a Game uses them and can never declare them. */
  export type Metrics = Record<string, Metric>

  /** Options every metric kind takes. */
  export interface MetricOpts<V> {
    start?: V                                        // default 0 / false
    range?: readonly [min: number, max: number]      // clamps
    // 'room' (default): lives as long as the Room. 'game': this Game's own, kept between visits. 'realm': this Game's own,
    // carried everywhere and readable by other Games. 'shared': the Realm's metric of this name and kind, one value shared
    // with every Game that declares the same.
    scope?: 'room' | 'game' | 'realm' | 'shared'
    renew?: 'round'                                  // back to `start` at each new round (v2: the first included)
    visible?: 'everyone' | 'owner'                   // default 'everyone'
    drift?: { by: number; every: Duration }          // moves by itself while its holder is in the Room
  }

  /** A whole number: add, set, compare. */
  export function int(o?: MetricOpts<number>): Metric<number>
  /** An int that cannot go below zero: spending from an empty one fails, which undoes the action and shows the stock refusal. */
  export function budget(o?: MetricOpts<number>): Metric<number>
  /** Yes or no. */
  export function flag(o?: MetricOpts<boolean>): Metric<boolean>

  // ── State pieces ───────────────────────────────────────────────────────────────────────────

  /** A grid board to keep in `state`: it is state, drawing, tap targets and text at once. `stones` names a material per seat. */
  export function board(columns: number, rows: number, o?: { stones?: string[] }): Board

  /** A board's read side and its effect builders. A cell is a Thing of kind 'cell' (id 'J10'). */
  export interface Board {
    empty(): Thing[]                                 // every empty cell
    heldBy(who: Thing): Thing[]                      // every cell holding that seat's stone
    at(cell: Thing): Thing                           // who holds the cell; 'nothing' if it is empty
    rays<N extends number>(from: Thing, length: N): Cells<N>[]  // the `length` cells leading away from `from`, in each of the eight directions where they fit. v2: a tuple when `length` is written as a number, so ([a, b, c]) => … holds under noUncheckedIndexedAccess.
    line(length: number, who: Thing): Thing[]        // the cells of a straight line of that seat's stones at least this long; empty if there is none
    put(cell: Thing, who: Thing): Effect             // place that seat's stone; fails if the cell is taken
    clear(cells: Thing | Thing[]): Effect            // take the stones off these cells
  }

  /** v2: `N` cells as a tuple ([Thing, Thing, Thing] for 3); a plain list when N is not a small whole number literal. */
  export type Cells<N extends number, R extends Thing[] = []> =
    number extends N ? Thing[] : R['length'] extends N ? R : R['length'] extends 32 ? Thing[] : Cells<N, [...R, Thing]>

  /**
   * v2: A deck of 52 playing cards to keep in `state`: a face-down draw pile, a face-up discard pile and one hand per seat.
   * Like a board it is state, drawing, tap targets and text at once. A hand shows its faces only on its holder's own
   * surface and text view; every other surface, and the stage, see backs and a count, and the top of the discard pile.
   * The server shuffles. The first deal happens by itself when play begins; a seat taken later is dealt in at the next
   * deal(); a seat that leaves has its hand put under the draw pile. `hand` = cards dealt to each seat (default 5).
   */
  export function deck(o?: { hand?: number }): Deck

  /** v2: A deck's read side and its effect builders. A rule runs on the server, so it may read any hand; a surface may not. */
  export interface Deck {
    hand(who: Thing): Card[]                         // the cards that seat holds
    top(): Card                                      // the face-up top of the discard pile; 'nothing' (suit '', rank 0) before the first deal
    card(thing: Thing): Card                         // read a thing — c.target, say — as the card it is; anything else reads as suit '', rank 0
    deal(): Effect                                   // gather all 52, shuffle, deal `hand` to each seat, turn one up
    draw(who: Thing, count?: number): Effect         // off the draw pile into their hand. An empty draw pile is first remade from the discard pile, less its top, shuffled; with no card to be had: not applicable.
    discard(card: Thing): Effect                     // from its holder's hand, face up onto the discard pile; fails if nobody holds it
  }

  /** v2: A playing card: a Thing of kind 'card' (id '8H', name 'eight of hearts'). rank: 1 ace … 11 jack, 12 queen, 13 king. */
  export interface Card extends Thing { readonly suit: string; readonly rank: number }

  // ── Presentation ───────────────────────────────────────────────────────────────────────────

  /**
   * The HUD. A module appears for whatever is declared — health, each metric, score, round, clock, turn, conditions — and
   * the inventory always. A key is a module: false omits it, a string picks a named style ('hearts'), an object sets
   * options. v2: every module has a one-line text form, and its options reach the text client too.
   * v2: no longer open-ended — a key that is not a stock module or one of the Game's metrics is a type error.
   */
  export interface Hud {
    inventory?: string | Record<string, unknown>     // may be restyled or moved, never removed
    health?: false | string | { steps?: number; lost?: string }  // v2: `steps` SHOWS health in that many equal steps without changing any rule's units; `lost` names a lost step ('wound' → "wounds 2 of 5")
    score?: Module
    round?: Module
    clock?: Module
    turn?: Module
    conditions?: Module
    layout?: Partial<Record<'top-left' | 'top' | 'top-right' | 'left' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right', string[]>>  // slot → modules
    accent?: string                                  // theme colour
  }

  /** v2: One HUD module's setting: false omits it, a string picks a named style, an object sets options. */
  export type Module = false | string | Record<string, unknown>

  /** v2: The stock messages a Game may reword; each has a default built from names. {who}, {target} and {item} fill in names. */
  export interface Messages {
    cantUse: string                                  // an item use that nothing here gives a meaning to
    notYourTurn: string
    noneLeft: string                                 // a spend from an empty budget ("no guesses left")
    doesNotFit: string                               // no room for an item
    notATarget: string                               // an action or a use aimed at something that is not one of its targets
    notHolding: string                               // an action sent without the thing it needs `holding`
    alreadyUsed: string                              // a meaning's `once` already spent
    notHere: string                                  // a named thing that is not within reach
    noExit: string                                   // text world: no way in that direction
  }

  /** A cue: what plays when something happens. Presentation only — it never changes state (a mark that stays is fx.mark). `tint` is a colour, or 'team'. `text` is its line in the text client. v2: 'team' is the acting traveler's team; {who} and {target} fill in names in `text`. */
  export interface Cue { sound?: string; visual?: string; tint?: string; text?: string; lasts?: Duration }

  // ── Effects ────────────────────────────────────────────────────────────────────────────────

  /** One change, as printable data. It ends applied, not applicable (harmless), or failed (the whole action is undone). S only ties fx.patch to the Game's state. */
  export interface Effect<S = any> { readonly effect: string; readonly changes?: (state: S) => void }

  /** The names of a thing's numeric metrics. */
  export type Num<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T]

  /** The names of a thing's numeric and yes/no metrics. */
  export type Val<T> = { [K in keyof T]: T[K] extends number | boolean ? K : never }[keyof T]

  /** The effect constructors, as `fx`. A rule returns a list; the server applies it all-or-nothing, then runs what it raised. Every applied effect prints itself. */
  export interface Fx {
    // a thing's numbers
    add<T extends Thing>(to: T, metric: Num<T>, by: number): Effect   // a negative amount spends; a budget fails at zero
    set<T extends Thing, K extends Val<T>>(to: T, metric: K, value: T[K]): Effect
    hurt(target: Thing, by: number): Effect                           // health, in this Game's units; not applicable where vitality is 'na'
    heal(target: Thing, by: number | 'full'): Effect
    afflict(target: Thing, condition: string): Effect                 // a carried condition; it acts only in Games that honour it
    eliminate(target: Thing): Effect                                  // a traveler: the core `eliminate` answer. A creature or piece: gone, leaving its `drops`.
    // items and the world
    take(who: Thing, thing: Thing): Effect                            // v2: they pick up a thing lying in the world or in an open container: the core `acquire` answer. If it no longer lies there: not applicable — harmless and silent. Wrap in fx.must to make that a failure.
    give(to: Thing, item: Thing): Effect                              // move the one real item to them; what cannot fit waits in their Realm mailbox. v2: for an item the Room holds (a prize, a loaner) — it fails if another traveler holds it; that is fx.move.
    move(item: Thing, from: Thing, to: Thing): Effect                 // fails if `from` no longer holds it, or `to` has no room
    drop(who: Thing, item?: Thing): Effect                            // leave a carried item where they stand; with no item, all they carry
    use(who: Thing, item: Thing, verb?: string): Effect               // they use the item as if they had chosen to (touching the mushroom eats it): the verb's mechanics, then its meaning here
    place(thing: Thing | string, at: Thing | string): Effect          // put a traveler or thing at a zone, place, cell or thing; ids work
    remove(thing: Thing | string): Effect                             // out of the Room for good; a real item is used up
    strike(target: Thing, by?: number): Effect                        // a blow: the thing's material decides (glass shatters, stone does not)
    mark(target: Thing, visual: string, tint?: string): Effect        // a lasting mark on a thing (a paint splat): state, so latecomers see it; under `rounds`, cleared at each new round. v2: `tint` is a colour, or 'team' (the acting traveler's team).
    // the Room
    patch<S>(change: NoInfer<Patch<S>>): Effect<S>                    // merge into Room state: objects by key; scalars and arrays replace; undefined deletes a key. Checked against the Game's state when the rule takes its context (`c => …`) — write it that way. v0: the server checks it again when it applies it — a key the declared state does not have, or a value of another type, fails the action.
    resolve(outcome: Outcome): Effect                                 // end the Room
    raise(action: string, about?: { who?: Thing; target?: Thing; amount?: number }): Effect  // a follow-on action, run after this one commits (v2: so against the state it left); `on` gives it meaning. v0: with triggers and a spine's own moments, this is the only thing that raises a follow-on; a state change never raises one by itself.
    // telling people — never state
    say(text: string, to?: Thing): Effect                             // to one traveler, or to the whole Room; {who} and {target} fill in names
    ask(who: Thing, question: { say: string[]; yes: Effect[] }): Effect  // a yes/no question; "yes" applies the effects
    cue(name: string, at?: Thing): Effect                             // v2: a stock cue, or yours from `cues` under that name
    refuse(message?: string): Effect                                  // refuse the whole action: nothing applies, and the actor sees the message. v2: an item being used is not spent.
    // modifiers
    must(...effects: Effect[]): Effect                                // here "not applicable" counts as failed, so the whole action is undone
    attempt(...effects: Effect[]): Effect                             // best-effort: the group applies all-or-nothing by itself, and its failure does not undo the rest
    once(...effects: Effect[]): Effect                                // applies the first time this rule reaches it in the Room, and never again. v2: per ROOM, whoever it is about — see onceEach.
    onceEach(who: Thing, ...effects: Effect[]): Effect                // v2: applies the first time this rule reaches it for THAT traveler in the Room, and never again for them (a welcome, a trap that catches everyone once)
  }

  /** The one effects namespace. */
  export const fx: Fx
}
