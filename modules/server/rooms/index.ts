import { asTyped, takesBoth, type Act, type Both, type Command } from '../../shared/commands';
import type { Card, Warning } from '../../shared/wire/messages/card';
import { joinCode, travelerId } from '../../shared/ids';
import type { Catalogue } from '../boot';
import type { Clock } from '../clock';
import { ConfigError, setting } from '../config';
import { actions, answers, intake, seat, tick, type Asked, type Outcome, type Row, type Unit, type Waiting } from '../dispatch';
import { dryRun } from '../dispatch/batch';
import { AT_NO_HEALTH, meets } from '../dispatch/when';
import { carry, heldIn, inventoryOf, mint, noItems, type Definition, type Items } from '../items';
import type { Shared } from '../items/shared';
import { litres } from '../items/settings';
import { dayOf, stockCommands } from '../items/stock';
import { acts } from '../conditions/policy';
import { door } from '../loader/door';
import type { Loaded } from '../loader/judge';
import { nearest } from '../loader/nearest';
import { worded } from '../loader/table';
import { made, read, readAt, registry, sheet, type Carried, type Sheet, type Value } from '../metrics';
import { node, type Node } from '../node';
import { seeded } from '../random';
import type { Traveler } from '../sessions';
import { moments } from '../spines/answers';
import type { Host, Raised } from '../spines';
import type { Store, Transaction } from '../store';
import { clocks, type Clocks } from './clocks';
import { milliseconds } from './settings';

/** How a traveler is in a Room: they play, or they watch. */
export type Presence = 'playing' | 'watching';

/**
 * How a traveler stands with a Room, as it is told: as they are in it; `away` once nothing of theirs has been
 * connected for as long as their place is held; `gone` from a Room that still keeps what they left.
 */
export type Standing = Presence | 'away' | 'gone';

/** Where a Room is in its life: a lobby until play begins, then playing, and resolved once it has a result — from where a rematch plays again, or it closes. */
export type Status = 'lobby' | 'playing' | 'resolved';

const START: Command = { name: 'start', label: 'start', slots: [] };
const REMATCH: Command = { name: 'rematch', label: 'rematch', slots: [] };

/** Whether a Game waits in a lobby for its minimum of players. */
const lobby = (game: Loaded): boolean => game.answers?.enter.answer === 'lobby';

/** How many of a Room's travelers are in it this way. */
const count = (room: Room, presence: Presence): number => [...room.present.values()].filter((each) => each === presence).length;

/** Where a Room is in its life. */
export function status(room: Room): Status {
  if (room.outcome !== undefined) return 'resolved';
  return lobby(room.game) && !room.started ? 'lobby' : 'playing';
}

/** The setting `wordNamingBoth` as it is at a Room: what each command list made there is sent with. `configure` lets it hold nothing but one of the three. */
export function wordNamingBoth(room: Room): Both {
  return setting(room.node, 'wordNamingBoth') as Both;
}

/** Commands as a list made at a Room carries them: where the setting `partOfAName` says there that a part of a name names nobody, each slot that takes a traveler and a thing is marked `wholeNames`. The setting is read at the Room's node, at each list. */
function wholeNamed<Listed extends Command>(room: Room, commands: Listed[]): Listed[] {
  if (setting(room.node, 'partOfAName') !== 'nobody') return commands;
  return commands.map((command) => ({ ...command, slots: command.slots.map((slot) => (takesBoth(slot) ? { ...slot, wholeNames: true as const } : slot)) }));
}

/** How a traveler stands with a Room. */
export function standing(room: Room, traveler: Traveler): Standing {
  return room.away.has(traveler) ? 'away' : (room.present.get(traveler) ?? 'gone');
}

/** Why a request is refused, as data: its kind, and what its words are built from. */
export type Refusal = { kind: string } & Record<string, unknown>;

/** Who is given a unit of a Room that did something there, to tell the Room of it. */
export type Told = (room: Room, unit: Unit) => void;

/** One live instance of a Game, with its own state, queue and dice. Its join code is the id of its node. */
export interface Room {
  readonly node: Node;
  readonly code: string;
  readonly game: Loaded;
  readonly spines: Host;
  /** The Game's `state`, as this Room has it. */
  state: unknown;
  /** The things of this Room by id, each with its values: one for every traveler who has taken a seat. */
  things: Map<string, Row>;
  /** What a blow took out of this Room, by id, each as it was: known to what names a target until the things it lay among are laid anew. */
  broken: Map<string, Row>;
  /** The Game's metrics as the Realm's registry holds them, by the names the Game's rules use, read at the decimals this Room's node gives now (the setting `metricDecimals`). */
  readonly sheet: Sheet;
  /** What each traveler who is here carries from Room to Room, by their name: their values of the metrics that live on the traveler. */
  carried: Carried;
  /** The items the Room holds: what lies in its world, and what each traveler who is here holds. */
  items: Items;
  /** The library's item definitions, by id. */
  readonly library: ReadonlyMap<string, Definition>;
  /** The library's materials, pieces and stock cues, by name. */
  readonly shared: Shared;
  /** The day it is, counted on the server's clock. */
  readonly day: () => number;
  /** The marks of what has applied once in this Room. */
  once: Set<string>;
  /** The open question of each traveler who has one, by their name. */
  asked: Map<string, Asked>;
  /** How the Room ended, once it has. */
  outcome: Outcome | undefined;
  /** What the Room's spines keep of their flow, by the spine's name: plain data, changed by effects alone and put back with everything else a unit holds. */
  flow: Record<string, unknown>;
  /** The triggers whose test is true now of each traveler, by their name: a trigger raises when its test becomes true. */
  met: Map<string, Set<number>>;
  /** What has arrived for this Room and has not run yet, in the order it arrived. */
  readonly queue: Waiting[];
  /** The units that ran here, the latest last: how each ended, and how each of its effects did. */
  readonly log: Unit[];
  /** Where every random draw of this Room comes from. */
  readonly random: () => number;
  /** How many times this Room has changed. */
  rev: number;
  /** Who is here, in the order they came, and how. */
  readonly present: Map<Traveler, Presence>;
  /** Who of those here is away: nothing of theirs has been connected for as long as their place is held. They keep it. */
  readonly away: Set<Traveler>;
  /** Whether play has begun: a lobby waits until it has. */
  started: boolean;
  /** The Room's time: milliseconds since it opened. */
  readonly time: () => number;
  /** Its clocks: a spine starts one for a step, a turn or a condition, and what it raises when it runs out is a tick of this Room. */
  readonly clocks: Clocks;
  /** How late a clock that waits for this traveler starts, in milliseconds: `textAllowance` where they are on a text surface, and otherwise not at all. */
  readonly allowance: (traveler: Traveler) => number;
}

/** The live Rooms of one Realm, and which of them each traveler is in: exactly one, and at first the hub. */
export class Rooms {
  readonly hub: Room;
  private readonly live = new Map<string, Room>();
  private readonly where = new Map<Traveler, Room>();
  private readonly places = new Map<string, Node>();
  /** How many instances of each item type the Realm has minted: the next one's id counts on. */
  private readonly minted = new Map<string, number>();
  /** The Realm's definitions of metrics: rebuilt at boot from the Games that loaded, and only ever added to. */
  readonly metrics = registry();
  private readonly sheets = new Map<Loaded, Sheet>();
  /** The clocks each Room runs for its spines, by name: the token its spine knows each by. */
  private readonly running = new WeakMap<Room, Map<string, number>>();
  /** Told of each Room that ends, where somebody keeps them: the dev channel does. */
  ended: (room: Room) => void = () => {};
  /** Told of each unit a Room's clock raised, where somebody tells the Room of it: the server does. */
  ticked: (room: Room, unit: Unit) => void = () => {};
  /** Whether a traveler is on a text surface, as whoever knows the surfaces says: the server does. */
  onText: (traveler: Traveler) => boolean = () => false;
  /** How one who is eliminated where the Game's answer is `leave` is taken back to the hub: the server does it, so that every surface is shown where they now are. */
  sent: (traveler: Traveler) => void = (traveler) => void this.leave(traveler);
  /** Whom a unit eliminated where the Game's answer is `leave`, until their Room has run what waits in it. */
  private readonly leaving: { room: Room; name: string }[] = [];

  /** `random` is the Realm's generator: it draws each Room's join code and the seed of each Room's own generator. */
  constructor(
    private readonly realm: Node,
    private readonly catalogue: Catalogue,
    private readonly random: () => number,
    private readonly store: Store,
    private readonly clock: Clock,
  ) {
    for (const each of catalogue.games) if (each.accepted) this.sheetOf(each);
    const capacity = setting(realm, 'inventoryCapacity');
    if (litres(capacity) === undefined) throw new ConfigError(`the setting inventoryCapacity is ${JSON.stringify(capacity)}, which is no volume · write one such as 40L`);
    const game = this.hubGame();
    const spines = catalogue.hosts.get(game.id);
    if (spines === undefined) throw new ConfigError(`the hub's Game, ${game.id}, did not load: threshold check says why`);
    this.hub = store.transaction((tx) => this.open(game, spines, tx));
  }

  /** The Game a traveler lands in: the one the setting `hub` names, or else the only Game that is not listed. */
  private hubGame(): Loaded {
    const named = setting(this.realm, 'hub');
    const games = this.catalogue.games;
    if (named !== '') {
      const game = games.find((each) => each.id === named);
      if (game !== undefined) return game;
      throw new ConfigError(`the setting hub names ${JSON.stringify(named)}, and no such Game is loaded · did you mean ${nearest(named, games.map((each) => each.id))}?`);
    }
    const unlisted = games.filter((each) => each.def?.listed === false);
    const [game] = unlisted;
    if (game !== undefined && unlisted.length === 1) return game;
    const found = unlisted.length === 0 ? 'none is unlisted' : `${unlisted.map((each) => each.id).join(' and ')} are unlisted`;
    throw new ConfigError(`no hub: of the Games loaded, ${found}, and the hub is the only Game that is · name the hub's Game with --games as well, or say which it is with the setting hub`);
  }

  /** The Place of a Game in the Realm's tree: the node its Rooms are under, where the Game's settings are read. */
  private placeOf(game: Loaded): Node {
    const place = this.places.get(game.id) ?? node({ id: game.id, type: 'game' }, this.realm);
    this.places.set(game.id, place);
    return place;
  }

  /** The sheet of a Game's metrics: made once, when its metrics are declared in the Realm's registry. It holds no setting: a Room reads it at its own node, each time (`readAt`). */
  private sheetOf(game: Loaded): Sheet {
    const made = this.sheets.get(game) ?? sheet(game, this.metrics);
    this.sheets.set(game, made);
    return made;
  }

  /** The Room this traveler is in. */
  of(traveler: Traveler): Room {
    return this.where.get(traveler) ?? this.hub;
  }

  /** Every live Room, the hub first and the rest in the order they opened. */
  all(): Room[] {
    return [...this.live.values()];
  }

  /** The live Room with this join code, in whatever case it is written. */
  byCode(code: string): Room | undefined {
    return this.live.get(code.toUpperCase());
  }

  /** A traveler's first contact: they land in the hub. `told` is given the unit of their landing where it did anything. */
  arrive(traveler: Traveler, told: Told = () => {}): void {
    this.land(traveler, told);
  }

  /**
   * What is behind `to`: the live Room with that code, or the Game with that id — with its one Room where that is open,
   * and with none where entering opens one. Or why there is nothing to enter.
   */
  private behind(to: string): { game: Loaded; spines: Host; room?: Room } | Refusal {
    const live = this.live.get(to.toUpperCase());
    if (live !== undefined) return { game: live.game, spines: live.spines, room: live };
    const doors = this.doors();
    const game = doors.find((each) => each.id === to);
    if (game === undefined) return { kind: 'no-such-door', word: asTyped(to), nearest: nearest(to, doors.map((each) => each.id)) };
    if (!game.accepted) return { kind: 'sealed', game: game.id, code: game.code };
    const spines = this.catalogue.hosts.get(game.id);
    if (spines === undefined) return { kind: 'not-built' };
    const many = game.def?.room?.many ?? spines.many;
    const room = many ? undefined : [...this.live.values()].find((each) => each.game === game);
    return { game, spines, ...(room === undefined ? {} : { room }) };
  }

  /**
   * The triggers of a Game that would raise at once about this traveler if they came in to play now (`v0:D46`): each
   * whose test is true of what they carry — what they lack, at its start — and of what the Room keeps for them, or
   * else would give them. Where health matters, the one built in is among them: health at most 0 raises `eliminate`.
   */
  private warnings(traveler: Traveler, game: Loaded, room: Room | undefined): Warning[] {
    const metrics = readAt(this.sheetOf(game), setting(room?.node ?? this.placeOf(game), 'metricDecimals'));
    const carried = new Map([[traveler.name, { ...made(metrics, 'traveler'), ...this.of(traveler).carried.get(traveler.name) }]]);
    const kept = room?.things.get(travelerId(traveler.name)) ?? { id: travelerId(traveler.name), kind: 'traveler', name: traveler.name, values: made(metrics, 'room') };
    const row = read(metrics, carried, kept);
    const builtIn = metrics.vital ? [AT_NO_HEALTH] : [];
    return [...(game.def?.triggers ?? []), ...builtIn].flatMap(({ raise, ...test }) => (meets(test, row) ? [{ raise, metric: test.metric, value: row.values[test.metric] ?? 0 }] : []));
  }

  /**
   * The door card of a Game or a Room, for this traveler (ARCH 6.5): its name, blurb and seats, the six answers in
   * words, how long its Room is kept, whose health it is, what it lays, what each item they carry means there, the
   * conditions that act there, a warning for each trigger their present values would fire, and its live Rooms.
   * Or why there is no such door.
   */
  card(traveler: Traveler, to: string): { card: Card['card'] } | { refusal: Refusal } {
    const behind = this.behind(to);
    if ('kind' in behind) return { refusal: behind };
    const { game } = behind;
    const [min = 1, max = min] = game.players ?? [];
    const rooms = behind.room === undefined ? this.all().filter((room) => room.game === game) : [behind.room];
    const card: Card['card'] = {
      name: game.def?.name ?? game.id,
      game: game.id,
      ...(game.def?.blurb === undefined ? {} : { blurb: game.def.blurb }),
      players: [min, max],
      answers: moments.flatMap((moment): [string, string][] => (game.answers === undefined ? [] : [[moment, worded(moment, game.answers[moment].answer)]])),
      keep: game.keep ?? '',
      ...door(game, this.catalogue, heldIn(this.of(traveler).items, inventoryOf(traveler.name)).map((instance) => instance.type), (id) => acts(game, behind.room?.node ?? this.placeOf(game), id)),
      warnings: this.seat(game, behind.room, 'play') === 'playing' ? this.warnings(traveler, game, behind.room) : [],
      rooms: rooms.map((room) => ({ code: room.code, status: status(room), playing: count(room, 'playing'), watching: count(room, 'watching') })),
    };
    return { card };
  }

  /**
   * A traveler in the hub enters `to`: the code of a live Room, or the id of a Game — whose one Room they join, or,
   * where the Game has many Rooms at once, a new Room. Gives why not, or nothing once they are there. Where a trigger
   * would raise about them at once, they are refused until they `confirm`, and no Room is opened for them. Their
   * entry is a unit of that Room (see `entry`), and the joining is its action. A unit that is refused because it ran
   * away undoes the joining as it undoes everything else: they are in the hub as they were, play has not begun, and
   * its refusal is why not.
   */
  enter(traveler: Traveler, to: string, as: 'play' | 'watch', confirm = false, told: Told = () => {}): Refusal | undefined {
    const from = this.of(traveler);
    if (from !== this.hub) return { kind: 'no-such-command' };
    const behind = this.behind(to);
    if ('kind' in behind) return behind;
    if (behind.room === from) return { kind: 'already-here' };
    const presence = this.seat(behind.game, behind.room, as);
    const warnings = presence === 'playing' ? this.warnings(traveler, behind.game, behind.room) : [];
    if (warnings.length > 0 && !confirm) return { kind: 'warned', to, warnings };
    const room = behind.room ?? this.store.transaction((tx) => this.open(behind.game, behind.spines, tx));
    const refusal = this.entry(traveler, room, presence, told, (tx) => this.join(traveler, room, presence, tx));
    const entered = this.of(traveler) === room;
    this.depart();
    return entered ? undefined : refusal;
  }

  /**
   * A traveler comes into a Room, as one unit of it, however they arrive (ARCH 4.2): by a door, or landing in the
   * hub. `joins` is the unit's action, and gives how it is undone. With it play begins, where they are the first to
   * play in a Game with no lobby or bring a lobby to its maximum; after it `enter` is raised about who came in to
   * play, then `start` where play began; once those have run the triggers whose test is true already raise, whatever
   * became of the two; and `told` is given each action of the unit that did anything. Gives why the unit was refused,
   * where it was.
   */
  private entry(traveler: Traveler, room: Room, presence: Presence, told: Told, joins: (tx: Transaction) => () => void): Refusal | undefined {
    const [, seats = Infinity] = room.game.players ?? [];
    const begins = presence === 'playing' && !room.started && (!lobby(room.game) || count(room, 'playing') + 1 >= seats);
    let refusal: Refusal | undefined;
    intake(
      room,
      { name: 'enter', who: traveler },
      this.store,
      (unit) => {
        refusal = this.noted(room, unit).refusal;
        if (unit.records.length > 0) told(room, unit);
      },
      (tx) => {
        const unjoin = joins(tx);
        room.started ||= begins;
        return () => {
          if (begins) room.started = false;
          unjoin();
        };
      },
      () => [...(presence === 'playing' ? [{ name: 'enter', who: traveler }] : []), ...(begins ? [{ name: 'start' }] : [])],
    );
    return refusal;
  }

  /**
   * A traveler lands in the hub, at first contact or from the Room they leave: an entry like any other, but that it
   * is never refused, for there is nowhere else to be. Where its unit runs away, all that its rules did is undone and
   * the landing stands: they are in the hub, with their seat and each metric they lacked at its start.
   */
  private land(traveler: Traveler, told: Told): void {
    const { hub } = this;
    this.entry(traveler, hub, 'playing', told, (tx) => {
      this.move(traveler, hub, 'playing', tx);
      return () => {};
    });
  }

  /**
   * A traveler in the hub joins a Room: the action of their entry's unit. Gives how it is undone: then the Room and
   * the hub hold who they held before it, in the order they came, neither has changed, and the store keeps what it
   * kept of where the traveler is, and what the traveler carries is with them in the hub, as they carried it. Of the Room's things the undoing takes the seat the joining set, out of the list
   * the Room then holds, and nothing else: what the unit's other actions did to them the unit puts back itself,
   * before it undoes the joining.
   */
  private join(traveler: Traveler, room: Room, presence: Presence, tx: Transaction): () => void {
    const { hub } = this;
    const key = `traveler/${traveler.name}`;
    const was = { rev: room.rev, seated: room.things.has(travelerId(traveler.name)), kept: tx.get(key), carried: hub.carried.get(traveler.name), hub: { rev: hub.rev, present: [...hub.present], asked: new Map(hub.asked), met: new Map(hub.met) } };
    this.move(traveler, room, presence, tx);
    return () => {
      room.present.delete(traveler);
      room.carried.delete(traveler.name);
      if (was.carried !== undefined) hub.carried.set(traveler.name, was.carried);
      carry(room.items, hub.items, traveler.name);
      if (!was.seated) room.things.delete(travelerId(traveler.name));
      room.rev = was.rev;
      hub.present.clear();
      for (const [each, how] of was.hub.present) hub.present.set(each, how);
      hub.asked = was.hub.asked;
      hub.met = was.hub.met;
      hub.rev = was.hub.rev;
      this.where.set(traveler, hub);
      tx.set(key, was.kept);
    };
  }

  /**
   * A traveler leaves the Room they are in and lands in the hub. Gives why not, or nothing once they are there. Of
   * one who played, `exit` is raised about them first, as a unit of that Room, while they are still in it: `told` is
   * given the unit where it did anything, and then the unit of their landing. Whatever the rules of either do, they
   * leave.
   */
  leave(traveler: Traveler, told: Told = () => {}): Refusal | undefined {
    const room = this.of(traveler);
    if (room === this.hub) return { kind: 'no-such-command' };
    if (room.present.get(traveler) === 'playing') {
      const ended = (unit: Unit) => {
        this.noted(room, unit);
        if (unit.records.length > 0) told(room, unit);
      };
      intake(room, { name: 'exit', who: traveler }, this.store, ended, () => () => {}, () => [{ name: 'exit', who: traveler }]);
    }
    this.land(traveler, told);
    this.gone(room);
    return undefined;
  }

  /** Tells a Room's spines that one of its travelers has gone away or has left, and runs what they raise about it as a tick of the Room. */
  private gone(room: Room): void {
    const raised = this.live.has(room.code) ? room.spines.gone(room) : [];
    if (raised.length > 0) for (const unit of tick(room, this.store, raised)) this.ticked(room, this.noted(room, unit));
    this.depart();
  }

  /**
   * Hands a traveler's act to their Room, where it waits its turn and runs as one unit; `ended` is told how that unit
   * ended. A command of the Room's own that it offers them now — `start`, `rematch` — is the Room's to act on.
   */
  act(traveler: Traveler, act: Act, ended: (unit: Unit) => void): void {
    const room = this.of(traveler);
    const own = this.stock(room, traveler).some((command) => command.name === act.name) ? this.own(room, act.name) : undefined;
    intake(room, { ...act, who: traveler }, this.store, (unit) => ended(this.noted(room, unit)), own?.does, own?.raises, own !== undefined);
    this.depart();
  }

  /** Whoever a unit eliminated where the Game's answer is `leave` goes back to the hub, once their Room has run what waited in it. */
  private depart(): void {
    for (const { room, name } of this.leaving.splice(0)) {
      const traveler = [...room.present.keys()].find((each) => each.name === name);
      if (traveler !== undefined && room !== this.hub) this.sent(traveler);
    }
  }

  /** The Room's own commands for this traveler now: for one who plays, `start` in a lobby that has its minimum, and `rematch` once the Room has resolved. */
  private stock(room: Room, traveler: Traveler): Command[] {
    if (room.present.get(traveler) !== 'playing') return [];
    if (room.outcome !== undefined) return [REMATCH];
    const [min = 1] = room.game.players ?? [];
    return status(room) === 'lobby' && count(room, 'playing') >= min ? [START] : [];
  }

  /**
   * What the Room does about a command of its own, as the action of that command's unit, with how it is undone, and
   * what it raises once that is done. `start`: play begins, and `start` is raised. `rematch`: see `again`.
   */
  private own(room: Room, name: string): { does: (tx: Transaction) => () => void; raises: () => Raised[] } {
    const starts = () => (room.started ? [{ name: 'start' }] : []);
    if (name === 'rematch') return { does: (tx) => this.again(room, tx), raises: starts };
    return {
      does: () => {
        room.started = true;
        return () => void (room.started = false);
      },
      raises: starts,
    };
  }

  /**
   * A rematch (ARCH 2, item 14): the Room, its code, its seats and its watchers stay, and everything the Room owns is
   * as a new Room has it — its state, its world, what a blow broke of it, each value it keeps for a traveler, what applied once, the open
   * questions, the result, its spines' flow. Its clocks follow the flow once the unit has ended: those of the game before are taken back. What a traveler carries is not the Room's, and is left alone. Play begins again at once,
   * unless the Game has a lobby and fewer than its minimum are in. Gives how it is undone: in the Room, and in what the
   * unit's transaction keeps of it.
   */
  private again(room: Room, tx: Transaction): () => void {
    const was = { state: room.state, things: room.things, broken: room.broken, once: room.once, asked: room.asked, outcome: room.outcome, flow: room.flow, met: room.met, started: room.started, rev: room.rev };
    const kept = [`room/${room.code}/state`, ...[...room.things.keys()].map((id) => `room/${room.code}/thing/${id}`)].map((key) => [key, tx.get(key)] as const);
    const fresh = (values: Record<string, Value>) => [...room.sheet.entries.values()].flatMap((entry) => (entry.where === 'room' && (entry.made || Object.hasOwn(values, entry.key)) ? [[entry.key, entry.start] as const] : []));
    room.state = structuredClone(room.game.def?.state);
    room.things = new Map([...room.things.values()].flatMap((row) => (row.kind === 'traveler' ? [[row.id, { id: row.id, kind: row.kind, name: row.name, values: Object.fromEntries(fresh(row.values)) }] as const] : [])));
    room.broken = new Map();
    room.once = new Set();
    room.asked = new Map();
    room.outcome = undefined;
    room.met = new Map();
    room.flow = {};
    room.spines.start(room);
    const [min = 1] = room.game.players ?? [];
    room.started = !lobby(room.game) || count(room, 'playing') >= min;
    room.rev += 1;
    tx.set(`room/${room.code}/state`, room.state);
    for (const [id, { values }] of room.things) tx.set(`room/${room.code}/thing/${id}`, values);
    return () => {
      Object.assign(room, was);
      for (const [key, value] of kept) tx.set(key, value);
    };
  }

  /** A traveler with nothing connected for as long as their place is held is away, and keeps it; `back` when something of theirs connects. Gives the Room where that changed how they stand. */
  absent(traveler: Traveler, away: boolean): Room | undefined {
    const room = this.of(traveler);
    if (room.away.has(traveler) === away) return undefined;
    if (away) room.away.add(traveler);
    else room.away.delete(traveler);
    room.rev += 1;
    if (away) this.gone(room);
    return room;
  }

  /**
   * Brings a Room's clocks in line with what its spines say they need, once a unit has ended: a clock they no longer
   * name is taken back, and one they name anew is started. Inside a unit no clock moves, so a unit that is refused or
   * runs away, a `start` or a `rematch` among them, leaves every clock as it ran (G-04).
   */
  private timed(room: Room): void {
    const running = this.running.get(room) ?? new Map<string, number>();
    this.running.set(room, running);
    const wanted = this.live.has(room.code) ? room.spines.clocks(room) : [];
    for (const name of [...running.keys()]) {
      if (wanted.some((each) => each.name === name)) continue;
      room.clocks.stop(name);
      running.delete(name);
    }
    for (const { name, token, ms, late, raised } of wanted) {
      if (running.get(name) === token) continue;
      room.clocks.start(name, ms, raised, late);
      running.set(name, token);
    }
  }

  /**
   * What a unit shows to be a bug of its Game is raised as a diagnostic, for every client to read, once for a rule or
   * an action however often it shows: a unit that ran past its follow-on budget, and a rule that answered twice and
   * not the same.
   */
  private noted(room: Room, unit: Unit): Unit {
    this.timed(room);
    const each = (records: Unit['records']): Unit['records'] => records.flatMap((record) => [record, ...each(record.group ?? [])]);
    for (const { effect, outcome, reason, undone, data } of unit.accepted ? each(unit.records) : []) {
      if (effect === 'eliminate' && outcome === 'applied' && reason === 'leaves' && undone !== true) this.leaving.push({ room, name: String(data.who) });
    }
    const raise = (code: string, message: string, hint: string) => {
      const known = this.catalogue.diagnostics.entries().some((entry) => entry.code === code && entry.game === room.game.id && entry.message === message);
      if (!known) this.catalogue.diagnostics.add({ level: 'error', game: room.game.id, code, message, hint });
    };
    if (unit.refusal?.kind === 'runaway') {
      const message = `${unit.action} ran more than ${String(unit.refusal.budget)} follow-ons, and the whole unit was undone`;
      raise('runaway', message, `a rule raises an action whose rule raises it again: threshold inspect log ${room.code} --failed shows the unit`);
    }
    for (const rule of unit.impure ?? []) {
      raise('impure-rule', `the rule ${rule} was asked twice with one context and gave two different lists of effects`, 'a rule reads its context and nothing else: no Math.random, no clock, nothing it keeps between calls');
    }
    return unit;
  }

  /** The spines' commands and then the Game's actions, each where its dry run is accepted — a spine's command that takes a target is tried with its first, and one that takes free text is offered as the spine gives it, for no dry run has the words — the others are `hidden`, each with why it would be refused; then the stock ones: `yes` and `no` while a question is open for this traveler; the Room's own, `start` or `rematch`; in the hub, where there is anything to enter, `door`, for the door card, and `enter`, with `watch` after it to enter as a watcher or `confirm` to enter past the card's warnings; `leave` anywhere else. Each slot, of a listed command or a hidden one, is marked as the setting `partOfAName` says at this Room now. */
  commands(traveler: Traveler) {
    const room = this.of(traveler);
    const doors = [...this.doors().filter((game) => game.accepted).map((game) => game.id), ...[...this.live.keys()].filter((code) => code !== this.hub.code)];
    const enter: Command = {
      name: 'enter',
      label: 'enter',
      slots: [
        { slot: 'target', options: doors.map((id) => ({ id })) },
        { slot: 'choice', options: [{ id: 'watch' }, { id: 'confirm' }], optional: true },
      ],
    };
    const door: Command = { name: 'door', label: 'door', slots: [{ slot: 'target', options: doors.map((id) => ({ id })) }] };
    const stock: Command[] = [...answers(room, traveler), ...this.stock(room, traveler), ...stockCommands(room, traveler.name), ...(room !== this.hub ? [{ name: 'leave', label: 'leave', slots: [] }] : doors.length === 0 ? [] : [door, enter])];
    const { listed, hidden } = actions(room, traveler);
    const offered: Command[] = [];
    for (const command of room.spines.commands(room, traveler)) {
      const target = command.slots.find(({ slot }) => slot === 'target')?.options?.[0]?.id;
      const typed = command.slots.some(({ slot }) => slot === 'text');
      const reason = typed ? undefined : dryRun(room, { name: command.name, who: traveler, ...(target === undefined ? {} : { target }) });
      if (reason === undefined) offered.push(command);
      else hidden.unshift({ ...command, reason });
    }
    return { type: 'commands' as const, rev: room.rev, wordNamingBoth: wordNamingBoth(room), commands: wholeNamed(room, [...offered, ...listed, ...stock]), hidden: wholeNamed(room, hidden) };
  }

  /** The Games that have a door: every one but those that say they are not listed. A refused Game's door is sealed. */
  private doors(): Loaded[] {
    return this.catalogue.games.filter((game) => game.def?.listed !== false);
  }

  /**
   * Opens a Room of a Game: a join code no live Room has and no Game's id spells, its own generator, and state of its
   * own, a copy of the Game's. The copy can be made: the loader refuses a Game whose state `structuredClone` cannot copy.
   */
  private open(game: Loaded, spines: Host, tx: Transaction): Room {
    const code = joinCode(this.random, { has: (drawn) => this.live.has(drawn) || this.catalogue.games.some((each) => each.id.toUpperCase() === drawn) });
    const seed = Math.floor(this.random() * 2 ** 32);
    const place = this.placeOf(game);
    const opened = this.clock.now();
    const metrics = this.sheetOf(game);
    const room: Room = {
      node: node({ id: code, type: 'room', tags: [game.id] }, place),
      code,
      game,
      spines,
      state: structuredClone(game.def?.state),
      things: new Map(),
      broken: new Map(),
      get sheet() {
        return readAt(metrics, setting(room.node, 'metricDecimals'));
      },
      carried: new Map(),
      items: noItems(),
      library: this.catalogue.items,
      shared: this.catalogue.shared,
      day: () => dayOf(this.clock.now()),
      once: new Set(),
      asked: new Map(),
      outcome: undefined,
      flow: {},
      met: new Map(),
      queue: [],
      log: [],
      random: seeded(seed),
      rev: 0,
      present: new Map(),
      away: new Set(),
      started: false,
      time: () => this.clock.now() - opened,
      clocks: clocks(this.clock, (raised) => {
        for (const unit of tick(room, this.store, [raised])) this.ticked(room, this.noted(room, unit));
        this.depart();
      }),
      allowance: (traveler) => (this.onText(traveler) ? (milliseconds(setting(room.node, 'textAllowance')) ?? 0) : 0),
    };
    this.live.set(code, room);
    const world = game.def?.world;
    mint(room.items, this.minted, this.catalogue.items, world !== undefined && 'things' in world ? (world.things ?? {}) : {});
    tx.set(`room/${code}`, { game: game.id, seed, keep: game.keep });
    spines.start(room);
    return room;
  }

  /**
   * Playing, where the traveler asked to play, the Game lets an arrival play, a seat is free and its lobby, where it
   * has one, has not started — or has, where its spine seats a latecomer and holds them out until its next round;
   * watching otherwise. Of a Room that is not open yet, every seat is free.
   */
  private seat(game: Loaded, room: Room | undefined, as: 'play' | 'watch'): Presence {
    const [, seats = Infinity] = game.players ?? [];
    const taken = room === undefined ? 0 : count(room, 'playing');
    const late = room !== undefined && lobby(game) && room.started && !room.spines.late;
    return as === 'watch' || game.answers?.enter.answer === 'watch' || taken >= seats || late ? 'watching' : 'playing';
  }

  /**
   * Takes a traveler from the Room they are in to another, with what they carry and every item they hold: a question open for them there
   * closes. A Room ends when its last traveler goes, where it is kept until empty, or until resolved and has resolved.
   */
  private move(traveler: Traveler, to: Room, presence: Presence, tx: Transaction): void {
    const from = this.where.get(traveler);
    const carried = from?.carried.get(traveler.name) ?? {};
    if (from !== undefined) {
      from.present.delete(traveler);
      from.carried.delete(traveler.name);
      carry(from.items, to.items, traveler.name);
      from.asked.delete(traveler.name);
      from.met.delete(traveler.name);
      from.away.delete(traveler);
      from.rev += 1;
      const over = from.game.keep === 'until-empty' || (from.game.keep === 'until-resolved' && from.outcome !== undefined);
      if (from.present.size === 0 && over && from !== this.hub) {
        this.live.delete(from.code);
        from.clocks.clear();
        tx.delete(`room/${from.code}`);
        for (const key of this.store.keys(`room/${from.code}/`)) tx.delete(key);
        this.ended(from);
      }
    }
    to.present.set(traveler, presence);
    to.carried.set(traveler.name, carried);
    if (presence === 'playing') seat(to, traveler);
    to.rev += 1;
    this.where.set(traveler, to);
    tx.set(`traveler/${traveler.name}`, { room: to.code, presence });
  }
}
