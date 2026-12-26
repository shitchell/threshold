// threshold.d.ts — the authoring surface of Threshold, round 2 of the sketches.
// Everything a game author can see. Nothing here is built yet; sketches are type-checked against this file.
//
// How to read it
// - A Game is ONE plain object passed to game() and exported as the file's default. Write only what differs from
//   the defaults: a Game that customizes nothing is a spine, its content, and the rules that are its own.
// - A SPINE (`world`, `rounds`, `turns` — at least one) brings drawing, camera, controls, HUD, the text client's
//   view and commands, the actions it raises, and the six core answers (the table above `Core`).
// - Almost everything is plain data. The only code is a RULE: a pure function, one context in, a list of effects
//   out. No I/O, no clock, no dice — the server rolls (`draw`, Loot) and stamps time (`left`).
// - A value per traveler is a METRIC. A value per Room is `state`. Every change to either is an effect.
// - Health amounts are in the Game's OWN units: with a ceiling of 3, fx.hurt(who, 1) is one heart, and zero is zero.
// - Durations and physical quantities are strings that carry their unit: '20s', '10min', '25kg', '40L', '1000m'.
// - Art, audio and cue files are found by folder beside the game file. Nothing here lists a file.
// - There is nothing to write for the text client: its view and its commands come from what you declare.
// - A helper written outside game() names its types itself: (c: Ctx<MyState, typeof myMetrics>) => …

declare module 'threshold' {
  // ── Entry points ───────────────────────────────────────────────────────────────────────────

  /** Define a Game. Its id is its folder name. A Game the loader refuses is shown to players in the hub, with the reason. */
  export function game<S = {}, M extends Metrics = {}>(def: GameDef<S, M> & { metrics?: { health?: never; height?: never } }): Game<S, M>

  /** A variant: the base plus a patch of the same shape (a theme is just a patch). Objects merge by key; scalars, arrays and functions replace. */
  export function extend<S, M, N extends Metrics = {}>(base: Game<S, M>, patch: Patch<GameDef<S, NoInfer<M> & N>> & { metrics?: N & { health?: never; height?: never } }): Game<S, M & N>

  /** A loadable Game: what game() and extend() return. */
  export interface Game<S, M> { readonly def: GameDef<S, M> }

  /** The shape of an extend() patch: every key optional, at any depth. Where a rule goes, `{ also: rule }` keeps the base's rule and appends this one's effects. */
  export type Patch<T> =
    T extends Rule<any, any> ? T | { also: T }
    : T extends ((...args: never[]) => unknown) | readonly unknown[] ? T
    : T extends object ? { [K in keyof T]?: Patch<T[K]> }
    : T

  // ── The one object a Game writes ───────────────────────────────────────────────────────────

  /** A Game's definition. S is the type of `state` and M the `metrics` map; both are inferred. Every key is optional. */
  export interface GameDef<S, M> {
    // Manifest
    name?: string                                    // door label; default: the folder name
    blurb?: string                                   // one sentence for the door and for `help`
    players?: number | readonly [min: number, max: number]  // one number = that many seats, and the rest watch; default [1, 8]
    teams?: number | { count?: number; friendlyFire?: boolean }  // auto-balanced sides (default 2); outcomes are reported per team
    room?: {
      keep?: 'until-empty' | 'until-resolved' | 'forever'  // how long a Room lives; the default follows the spine
      many?: boolean                                 // several Rooms at once (tables), or one that everyone joins; the default follows the spine
      judge?: 'arrival' | 'tick-start'               // judge actions in arrival order (default), or all of a tick against the state at its start
    }
    needs?: ('realm.games' | 'travel' | 'server.status')[]  // hub only: powers the Realm owner must grant
    listed?: boolean                                 // false = no door of its own (the hub)

    // Spine — at least one
    world?: World                                    // a space with bodies in it
    rounds?: Rounds<S, M>                            // everyone acts at once against a clock, step by step
    turns?: 'alternate' | { lasts?: Duration; onTimeout?: 'pass' | 'forfeit' }  // only the seat on turn may act; an accepted act ends the turn

    // State
    state?: S                                        // per Room; the initial value fixes its type. A state piece (board) draws and prints itself.
    metrics?: M                                      // per traveler; read as who.<name>; each gets a HUD meter and a text line; owned by this Game as <game>:<name>

    // Rules
    actions?: Record<string, Action<S, M>>           // what a player may do beyond what the spine offers. Only these, and the spine's own inputs, can come from a surface.
    on?: Record<string, Rule<S, M> | Record<string, Rule<S, M>>>  // what a raised action means — see "Actions a rule can answer" below
    interpret?: Record<string, Meaning<S, M>>        // what a carried item's conferral means here, keyed by what it confers (damage, vitality, influence…)
    refuse?: Record<string, string>                  // verb, tag or item id → the message; checked before `interpret`. The inventory itself is never hidden.
    conditions?: Record<string, boolean | { endsOn?: string; while?: Test<M>; pace?: Duration | 'action' | 'turn' | 'round' }>  // see "Conditions" below
    triggers?: (Test<M> & { raise: string })[]       // when a traveler's metric meets the test, raise an action about them. Data, so the door can warn before entry.
    items?: { lend?: string[]; prize?: string }      // item ids: a loaner for anyone who lacks one (taken back when the Room ends); a prize for the winners
    features?: 'exchange'[]                          // shared behaviours switched on here. exchange: two travelers offer, confirm and swap, all-or-nothing

    // The six core answers — the spine gives them; write one only to differ
    core?: Core<S, M>

    // Presentation — none of it changes a rule
    look?: string | readonly string[]                // preferred asset flavors, in order ('8-bit'); each asset falls back to the default
    hud?: Hud
    cues?: Record<string, string | Cue>              // the action or effect it plays on (wrong, jump, hurt, resolve, travel…) → a sound name, or a Cue
    materials?: Record<string, { from?: string; look?: string; tint?: string }>  // re-mix a material: reacts like `from` (default: itself), looks like `look`
    pieces?: Record<string, Record<string, unknown>> // piece kind → style options (card: { corners: 'round', font: 'marker' })
    messages?: Record<string, string>                // stock message (cantUse, notYourTurn, noExit, notHere…) → your wording
    camera?: string                                  // a named rig ('orbit'); the default comes from the spine
    views?: Partial<Record<'stage' | 'phone' | 'desktop', World>>  // another layout of the same things for one kind of surface. The stage is the Room's shared screen: public state only.
  }

  // Actions a rule can answer in `on`. A value is a rule, or a table of rules keyed by the id or kind of the thing the
  // action happened to (touch: { coin: … }, eliminate: { troll: … }).
  //   - what the spine raises: listed at each world kind and step kind
  //   - the core moments: enter, exit, eliminate, acquire, resolve. A rule here ADDS to the stock behaviour chosen in
  //     `core`; it never replaces it (a traveler is still placed, still leaves, still respawns).
  //   - whatever a trigger or fx.raise names
  //
  // Conditions. A carried condition (poisoned) is dormant here unless listed: `true` honours it, `false` refuses it even
  // if the Realm switches it on. `endsOn` names the action that ends it here. `pace` is how fast its clock runs here (it
  // never runs where the condition is dormant). `while` makes a local condition: held while the test is true, never carried out.

  // What each spine answers, so that you write nothing. WRITE IT = the loader refuses the Game until `core` says it.
  //   spine              enter                          exit     eliminate  acquire    vitality  resolve              Room kept
  //   rounds             lobby; latecomers watch, then  leave    na         na         na        by-score, or the     until empty
  //                      join at the next round                                                  bestOf winner
  //   turns              seat                           forfeit  na         na         na        WRITE IT             until empty
  //   side-view, arena   lobby, then at spawn           leave    respawn    inventory  WRITE IT  WRITE IT             until empty
  //   first-person       anytime, where you last stood  leave    respawn    inventory  WRITE IT  na                   forever
  //   text               anytime, at `start`            leave    leave      inventory  WRITE IT  when a rule returns  until empty
  //                                                                                              fx.resolve
  //   hall, cards        anytime                        leave    na         inventory  na        na                   forever
  //   a world + rounds   rounds answers enter, eliminate ('out-until-next-round') and resolve; the world answers the rest

  /** The six answers every Game gives. All data, so the loader prints the six and the door shows them. Rules for these moments go in `on`. */
  export interface Core<S, M> {
    enter?: 'lobby' | 'seat' | 'anytime' | 'watch'   // wait for the `players` minimum · take a free seat, else watch · drop in · watch only
    exit?: 'leave' | 'forfeit'                       // walk out with what you carry · leaving hands the match to the others
    eliminate?: 'na' | 'spectate' | 'respawn' | 'out-until-next-round' | 'leave'  // 'leave' sends them back to the hub. Respawn refills borrowed health; with real health, on.eliminate says what they wake with.
    acquire?: 'na' | 'inventory' | { limit: `${number}kg` | `${number}L` }  // into the traveler's real inventory; `limit` caps all they carry here, by mass or by volume
    vitality?: 'na' | 'health' | { ceiling?: number; mode?: 'real' | 'borrowed' }  // see "Vitality" below
    resolve?: 'na' | 'by-score' | { when: When<M>; outcome?: Outcome } | ((c: Ctx<S, M>) => Outcome | Falsy)  // outcome defaults to ranks by score. A function is asked after every applied action; prefer the data form.
  }

  // Vitality. 'health' = health matters here, on a scale of 100; `ceiling` gives the Game its own scale (3 hearts). With
  // either, "health reaches 0 → eliminate" is in force, and `damage` and `vitality` have their stock meanings.
  // mode 'real': the traveler's one real health — what happens here follows them out. mode 'borrowed': everyone starts at
  // the ceiling, items still heal, and nothing is written back. Default: real if the Room is kept forever, else borrowed.

  // ── What a rule is ─────────────────────────────────────────────────────────────────────────

  /** A rule: pure, context in, effects out. Falsy entries are dropped, so `cond && fx.say(…)` works. */
  export type Rule<S, M> = (c: Ctx<S, M>) => (Effect<S> | Falsy)[]

  /** What a rule may return in place of an effect to mean "nothing". */
  export type Falsy = false | 0 | '' | null | undefined

  /** Everything a rule may read. What an action does not carry reads as a thing of kind 'nothing' or as 0 — never undefined. */
  export interface Ctx<S, M> {
    who: Thing<M>            // whoever the action is about: the one who acted, entered, was eliminated (a traveler, or a creature)
    target: Thing<M>         // what was picked, touched or aimed at (a miss: 'nothing'). For a use with no aim, such as eating, the user.
    item: Thing<M>           // the item being used; 'nothing' outside an item use
    amount: number           // the number the action carries, already in this Game's units: what the item confers, the votes an answer got
    state: S                 // Room state, read-only
    round: number            // under `rounds`: the current round, counted from 0
    entry: unknown           // under `rounds`: this round's entry from `each`
    left: number             // seconds left on the running step or turn clock when the action arrived (Infinity with no clock)
    world: WorldView<M>      // the read side of the Room
  }

  /** Anything a rule can point at: a traveler, a creature, a piece of the world, a board cell, an item. What a thing lacks reads as 0 or false, and an effect on it ends "not applicable" — harmless. Compare things with ===. */
  export type Thing<M = {}> = Basics<M> & { readonly [K in keyof M]: M[K] extends Metric<infer V> ? V : never }

  /** The fields every Thing has; the Game's own metrics are read beside them (who.guesses). */
  export interface Basics<M> {
    readonly id: string
    readonly kind: string            // 'traveler', 'nothing', or what it is: 'coin', 'spikes', 'zombie', 'cell', 'place'…
    readonly name: string
    readonly team?: string
    readonly opponent: Thing<M>      // the other seat in a two-seat Game; otherwise the next seat in turn order
    readonly health: number          // built in; in this Game's units
    readonly height: number          // built in; metres, shown to each viewer in their own units
    readonly score: number           // every Room keeps one per traveler; 'by-score' ranks on it
    is(tag: string): boolean         // a tag of the thing, of its item definition or of its material: is('weapon'), is('glass')
  }

  /** The read side of the Room, as c.world. */
  export interface WorldView<M> {
    readonly travelers: Thing<M>[]                   // everyone playing in this Room, in seat order (not those watching)
    things(kind?: string): Thing<M>[]                // the things in the world, or those with this id or kind
  }

  /** Something a player may do. Its key is the control's label and the text command; it is listed only when possible. */
  export interface Action<S, M> {
    target?: string | ((c: Ctx<S, M>) => Thing[])    // legal targets: the id or kind of a thing within reach ('troll', 'traveler'), or a list. Drives taps, highlights, refusal and the command.
    holding?: string                                 // an item or Room-only thing the actor must carry
    when?: (c: Ctx<S, M>) => boolean                 // hidden, and refused if sent, while false
    do: Rule<S, M>
  }

  /** What a conferral means here: a stock word, a rule (c.item, c.amount and c.target are set), or either with its own targets and use limit. */
  export type Meaning<S, M> = Stock | Rule<S, M> | { do: Stock | Rule<S, M>; target?: Action<S, M>['target']; once?: 'step' | 'round' | 'room' }

  /** Stock meanings: hurt or heal the target by the amount · eliminate the target · weigh the user's pick in the current poll by the amount. */
  export type Stock = 'hurt' | 'heal' | 'eliminate' | 'weigh'

  // Unasked, wherever health applies, `damage` means 'hurt' (on a thing with no health: fx.strike) and `vitality` means
  // 'heal'; and a conferral named after a condition this Game honours afflicts it. Where nothing gives a use a meaning,
  // or `refuse` names it, the player sees a can't-use message: yours from `refuse`, else the item's own, else
  // messages.cantUse. The verb owns its mechanics (consume uses the item up; shoot spends a round and picks the aimed
  // target); `interpret` only says what the conferred number means.

  /** A test on one traveler's metric — data, so the door and the text client can print it. */
  export interface Test<M> { metric: NoInfer<Name<M>>; atMost?: number; atLeast?: number; is?: boolean }

  /** A named predicate over the whole Room, checked after every applied action. `everyoneAt` names a zone or place. */
  export type When<M> = { everyone: Test<M> } | { anyone: Test<M> } | { everyoneAt: string }

  /** How a Room ended. `because` is printed with the result; `at` is where it was decided (the winning line), for the result cue. */
  export interface Outcome { winner?: Thing; winners?: 'everyone' | 'nobody' | Thing[]; ranks?: Thing[]; because?: string; at?: Thing[] }

  /** A metric's name: one of the Game's own, or a built-in. */
  export type Name<M> = (keyof M & string) | 'health' | 'height' | 'score'

  /** A length of time: '20s', '10min', '1h', '1d'. */
  export type Duration = `${number}${'s' | 'min' | 'h' | 'd'}`

  // ── Rounds and steps ───────────────────────────────────────────────────────────────────────

  /** Runs its steps in order, once per round. Owns the round counter, per-round renewals, the late-join boundary and the clocks. Public state shows on the stage; each traveler answers on their own surface. */
  export interface Rounds<S, M> {
    count?: number                                   // how many rounds; default: one per entry of `each`
    each?: readonly Entry[] | { draw: readonly Entry[] }  // one entry per round, in order — or drawn by the server, without repeats. Steps read their unset options from it.
    bestOf?: number                                  // rounds are won, not scored: the first side to win most of this many wins
    wonBy?: 'last-standing' | 'last-team-standing'   // how one round is won
    lasts?: Duration                                 // a clock on the whole round
    steps?: Record<string, Step<S, M>>               // run in order; the key is the step's id and its default label
  }

  /** What one round is about: a question, or a question with its choices and the index of the right one. Other keys are yours (read c.entry). */
  export type Entry = string | { question?: string; choices?: readonly string[]; right?: number; [more: string]: unknown }

  /** One step of a round: one of the kinds in Steps, plus the options every step takes. */
  export type Step<S, M> = Steps<M>[keyof Steps<M>] & {
    label?: string                                   // shown, and used as the text command, in place of the key
    lasts?: Duration                                 // the step's clock; the step also ends when nobody can still act
    until?: When<M>                                  // ends early when true
    on?: Record<string, Rule<S, M>>                  // what the actions this step raises mean
    interpret?: Record<string, Meaning<S, M>>        // item meanings that hold only in this step, for travelers who can still act in it
  }

  /** The step kinds, by `kind`. */
  export interface Steps<M> {
    // Nothing built in: it waits for `lasts` or `until`, and `on` answers whatever is raised meanwhile.
    bare: { kind?: undefined }
    // Everyone answers in private, on their own surface. Answers stay sealed until a reveal. Raises `answer` (who = the author).
    ask: {
      kind: 'ask'
      question?: string | { draw: readonly string[] }  // default: the round's entry
      accept?: (text: string) => true | string       // checked before an answer is sealed; a string rejects it, with that message, to its author only
    }
    // Everyone picks one choice. With `right` it raises `right` or `wrong` (who = the picker) and plays the cue of that name.
    // Without, it raises `pick` (who = the picker, target = the author of the choice, amount = the pick's weight).
    poll: {
      kind: 'poll'
      question?: string                              // default: the round's entry
      choices?: readonly string[] | string           // the choices — or the id of an earlier `ask` step, whose sealed answers they are (shuffled, unsigned)
      right?: number                                 // index of the right choice
      notOwn?: boolean                               // nobody may pick their own answer
      costs?: NoInfer<Name<M>>                       // a metric spent per pick: with none left the pick is refused, and the step ends when nobody can pick
      of?: string                                    // material of the choice cards ('glass')
      audience?: number                              // weight of a watcher's pick; default 0: watchers do not vote
    }
    // Shows the round's sealed answers and picks, and the right choice, on the stage and as text.
    // Raises `shown` once per answer (who = its author, amount = the weight of the picks it got).
    reveal: { kind: 'reveal' }
  }

  // ── Worlds ─────────────────────────────────────────────────────────────────────────────────

  /** A world: content as data. Its kind owns space, bodies, camera, controls, the text layout and its verbs (go to a named thing, aim by name), and the actions it raises for `on`. */
  export type World = Worlds[keyof Worlds]

  /** The world kinds, by `kind`. Each takes `things`: id → ThingDef. A real-time kind is ticked without your saying so. */
  export interface Worlds {
    // Run and jump, seen from the side. Raises touch, bonk (a head hits a thing from below) and fall (left the map).
    'side-view': {
      kind: 'side-view'
      map: readonly string[]                         // rows of characters; a character not in the legend is empty space
      legend: Record<string, string | ThingDef>      // character → a library piece by name ('floor'), or a ThingDef
      things?: Record<string, ThingDef>              // more things, each placed with `at: [col, row]`
      avatar?: { airJumps?: number }
    }
    // An open 3D world seen through the traveler's eyes. Raises touch; an item use arrives with the aimed thing as its target.
    'first-person': {
      kind: 'first-person'
      size: `${number}m`                             // edge of the square world
      things?: Record<string, ThingDef>              // with `count` and no `at`: scattered once, from the Room's seed
    }
    // A library layout with team bases and named cover. Raises what first-person raises.
    arena: { kind: 'arena'; layout?: string; things?: Record<string, ThingDef> }
    // A world of pure text: look, go, examine, take, drop, inventory. Raises arrive (target = the place), take and drop.
    text: {
      kind: 'text'
      start: string                                  // place id
      places: Record<string, { text: string; exits?: Record<string, string> }>  // exits: direction → place id
      things?: Record<string, ThingDef>              // each placed with `at: <place id>`
    }
    // A walkable room with a door for every listed Game (or for each id in `doors`). A door previews the entry, warns,
    // confirms and travels. A Game that failed to load gets a sealed door that says why, and a notice lists server warnings.
    hall: { kind: 'hall'; doors?: string[]; things?: Record<string, ThingDef> }
    // The same things as a flat grid of cards; tapping a card is walking up to the thing. Meant for `views`.
    cards: { kind: 'cards'; things?: Record<string, ThingDef> }
  }

  /** One thing in a world: a piece, an item lying there, a creature, a spot. Its key is its id — and its kind, unless `piece` or `item` names one. */
  export interface ThingDef {
    piece?: string                                   // a library piece: floor, block, spikes, flag, door, crate, card, house, chest, zombie…
    of?: string                                      // material: the piece inherits its look and its reactions (glass shatters, wood burns)
    item?: string                                    // a real shared item, by id, created here once per Room (the door counts it). Taking it moves it into the taker's real inventory.
    zone?: string                                    // names the spot for rules and predicates: 'spawn', 'checkpoint', 'exit'
    at?: string | readonly [col: number, row: number]  // where it starts: a place id, or a map cell. With neither `at` nor `count` it is not in the world yet.
    text?: string                                    // what look / examine prints
    take?: boolean                                   // a Room-only thing that can be carried here; it never leaves the Room
    health?: number                                  // makes it a creature or a breakable: hurt, healed and eliminated like a traveler (this Game's units)
    confers?: Record<string, number>                 // what touching it, or being hit by it, confers — read through `interpret` like an item's (spikes: { damage: 1 })
    count?: number                                   // how many
    holds?: Loot                                     // a container: what it holds
    drops?: Loot                                     // left in a pile where it is eliminated
    every?: Duration                                 // it comes back, or refills, after this long
  }

  /** Randomness as data: the server rolls. `roll` = how many draws (a number, or [min, max]); `of` = item id → weight. Only declared data such as this, `item`, `lend` and `prize` can create a real item. */
  export interface Loot { roll: number | readonly number[]; of: Record<string, number> }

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
    renew?: 'round'                                  // back to `start` at each new round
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
    rays(from: Thing, length: number): Thing[][]     // the `length` cells leading away from `from`, in each direction where they fit
    line(length: number, who: Thing): Thing[]        // the cells of a straight line of that seat's stones at least this long; empty if there is none
    put(cell: Thing, who: Thing): Effect             // place that seat's stone; fails if the cell is taken
    clear(cells: Thing | Thing[]): Effect            // take the stones off these cells
  }

  // ── Presentation ───────────────────────────────────────────────────────────────────────────

  /** The HUD. A module appears for whatever is declared — health, each metric, score, round, clock, turn, conditions — and the inventory always. A key is a module: false omits it, a string picks a named style ('hearts'), an object sets options. */
  export interface Hud {
    inventory?: string | Record<string, unknown>     // may be restyled or moved, never removed
    layout?: Partial<Record<'top-left' | 'top' | 'top-right' | 'left' | 'right' | 'bottom-left' | 'bottom' | 'bottom-right', string[]>>  // slot → modules
    accent?: string                                  // theme colour
    [module: string]: false | string | object | undefined
  }

  /** A cue: what plays when something happens. Presentation only — it never changes state (a mark that stays is fx.mark). `tint` is a colour, or 'team'. `text` is its line in the text client. */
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
    give(to: Thing, item: Thing): Effect                              // move the one real item to them; what cannot fit waits in their Realm mailbox
    move(item: Thing, from: Thing, to: Thing): Effect                 // fails if `from` no longer holds it, or `to` has no room
    drop(who: Thing, item?: Thing): Effect                            // leave a carried item where they stand; with no item, all they carry
    use(who: Thing, item: Thing, verb?: string): Effect               // they use the item as if they had chosen to (touching the mushroom eats it): the verb's mechanics, then its meaning here
    place(thing: Thing | string, at: Thing | string): Effect          // put a traveler or thing at a zone, place, cell or thing; ids work
    remove(thing: Thing | string): Effect                             // out of the Room for good; a real item is used up
    strike(target: Thing, by?: number): Effect                        // a blow: the thing's material decides (glass shatters, stone does not)
    mark(target: Thing, visual: string, tint?: string): Effect        // a lasting mark on a thing (a paint splat): state, so latecomers see it; under `rounds`, cleared at each new round
    // the Room
    patch<S>(change: NoInfer<Patch<S>>): Effect<S>                    // merge into Room state: objects by key; scalars and arrays replace; undefined deletes a key
    resolve(outcome: Outcome): Effect                                 // end the Room
    raise(action: string, about?: { who?: Thing; target?: Thing; amount?: number }): Effect  // a follow-on action, run after this one commits; `on` gives it meaning
    // telling people — never state
    say(text: string, to?: Thing): Effect                             // to one traveler, or to the whole Room; {who} and {target} fill in names
    ask(who: Thing, question: { say: string[]; yes: Effect[] }): Effect  // a yes/no question; "yes" applies the effects
    cue(name: string, at?: Thing): Effect
    refuse(message?: string): Effect                                  // refuse the whole action: nothing applies, and the actor sees the message
    // modifiers
    must(...effects: Effect[]): Effect                                // here "not applicable" counts as failed, so the whole action is undone
    attempt(...effects: Effect[]): Effect                             // best-effort: the group applies all-or-nothing by itself, and its failure does not undo the rest
    once(...effects: Effect[]): Effect                                // applies the first time this rule reaches it in the Room, and never again
  }

  /** The one effects namespace. */
  export const fx: Fx
}
