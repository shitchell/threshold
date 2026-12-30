import type { Act, Command } from '../../shared/commands';
import { joinCode } from '../../shared/ids';
import type { Catalogue } from '../boot';
import { ConfigError, setting } from '../config';
import { actions, answers, intake, seat, type Asked, type Outcome, type Row, type Unit, type Waiting } from '../dispatch';
import type { Loaded } from '../loader/judge';
import { nearest } from '../loader/nearest';
import { registry, sheet, type Carried, type Sheet } from '../metrics';
import { node, type Node } from '../node';
import { seeded } from '../random';
import type { Traveler } from '../sessions';
import type { Host } from '../spines';
import type { Store, Transaction } from '../store';

/** How a traveler is in a Room. */
export type Presence = 'playing' | 'watching';

/** Why a request is refused, as data: its kind, and what its words are built from. */
export type Refusal = { kind: string } & Record<string, unknown>;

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
  /** The Game's metrics as the Realm's registry holds them, by the names the Game's rules use. */
  readonly sheet: Sheet;
  /** What each traveler who is here carries from Room to Room, by their name: their values of the metrics that live on the traveler. */
  carried: Carried;
  /** The marks of what has applied once in this Room. */
  once: Set<string>;
  /** The open question of each traveler who has one, by their name. */
  asked: Map<string, Asked>;
  /** How the Room ended, once it has. */
  outcome: Outcome | undefined;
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
}

/** The live Rooms of one Realm, and which of them each traveler is in: exactly one, and at first the hub. */
export class Rooms {
  readonly hub: Room;
  private readonly live = new Map<string, Room>();
  private readonly where = new Map<Traveler, Room>();
  private readonly places = new Map<string, Node>();
  /** The Realm's definitions of metrics: rebuilt at boot from the Games that loaded, and only ever added to. */
  readonly metrics = registry();
  private readonly sheets = new Map<Loaded, Sheet>();
  /** Told of each Room that ends, where somebody keeps them: the dev channel does. */
  ended: (room: Room) => void = () => {};

  /** `random` is the Realm's generator: it draws each Room's join code and the seed of each Room's own generator. */
  constructor(
    private readonly realm: Node,
    private readonly catalogue: Catalogue,
    private readonly random: () => number,
    private readonly store: Store,
  ) {
    for (const each of catalogue.games) if (each.accepted) this.sheetOf(each);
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

  /** The sheet of a Game's metrics: made once, when its metrics are declared in the Realm's registry. */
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

  /** A traveler's first contact: they land in the hub. */
  arrive(traveler: Traveler): void {
    this.store.transaction((tx) => this.move(traveler, this.hub, 'playing', tx));
  }

  /**
   * A traveler in the hub enters `to`: the code of a live Room, or the id of a Game — whose one Room they join, or,
   * where the Game has many Rooms at once, a new Room. Gives why not, or nothing once they are there. Their entry is a
   * unit of that Room, and the joining is its action: after it the triggers whose test is true of them already raise,
   * and `told` is given the unit where it did anything. A unit that is refused — it ran away — undoes the joining as
   * it undoes everything else: they are in the hub as they were, and its refusal is why not.
   */
  enter(traveler: Traveler, to: string, as: 'play' | 'watch', told: (room: Room, unit: Unit) => void = () => {}): Refusal | undefined {
    const from = this.of(traveler);
    if (from !== this.hub) return { kind: 'no-such-command' };
    const room = this.store.transaction((tx) => this.live.get(to.toUpperCase()) ?? this.door(to, tx));
    if ('kind' in room) return room;
    if (room === from) return { kind: 'already-here' };
    let refusal: Refusal | undefined;
    intake(
      room,
      { name: 'enter', who: traveler },
      this.store,
      (unit) => {
        refusal = this.noted(room, unit).refusal;
        if (unit.records.length > 0) told(room, unit);
      },
      (tx) => this.join(traveler, room, this.seat(room, as), tx),
    );
    return refusal;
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
    const was = { rev: room.rev, seated: room.things.has(traveler.name), kept: tx.get(key), carried: hub.carried.get(traveler.name), hub: { rev: hub.rev, present: [...hub.present], asked: new Map(hub.asked), met: new Map(hub.met) } };
    this.move(traveler, room, presence, tx);
    return () => {
      room.present.delete(traveler);
      room.carried.delete(traveler.name);
      if (was.carried !== undefined) hub.carried.set(traveler.name, was.carried);
      if (!was.seated) room.things.delete(traveler.name);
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

  /** A traveler leaves the Room they are in and lands in the hub. Gives why not, or nothing once they are there. */
  leave(traveler: Traveler): Refusal | undefined {
    if (this.of(traveler) === this.hub) return { kind: 'no-such-command' };
    this.store.transaction((tx) => this.move(traveler, this.hub, 'playing', tx));
    return undefined;
  }

  /** Hands a traveler's act to their Room, where it waits its turn and runs as one unit; `ended` is told how that unit ended. */
  act(traveler: Traveler, act: Act, ended: (unit: Unit) => void): void {
    const room = this.of(traveler);
    intake(room, { ...act, who: traveler }, this.store, (unit) => ended(this.noted(room, unit)));
  }

  /**
   * What a unit shows to be a bug of its Game is raised as a diagnostic, for every client to read, once for a rule or
   * an action however often it shows: a unit that ran past its follow-on budget, and a rule that answered twice and
   * not the same.
   */
  private noted(room: Room, unit: Unit): Unit {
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

  /** The spines' commands, then the Game's actions whose dry run is accepted — the others are `hidden`, each with why it would be refused — then the stock ones: `yes` and `no` while a question is open for this traveler; in the hub `enter`, with `watch` after it to enter as a watcher; `leave` anywhere else. */
  commands(traveler: Traveler) {
    const room = this.of(traveler);
    const doors = [...this.doors().filter((game) => game.accepted).map((game) => game.id), ...[...this.live.keys()].filter((code) => code !== this.hub.code)];
    const enter: Command = {
      name: 'enter',
      label: 'enter',
      slots: [
        { slot: 'target', options: doors.map((id) => ({ id })) },
        { slot: 'choice', options: [{ id: 'watch' }], optional: true },
      ],
    };
    const stock: Command[] = [...answers(room, traveler), ...(room === this.hub ? [enter] : [{ name: 'leave', label: 'leave', slots: [] }])];
    const { listed, hidden } = actions(room, traveler);
    return { type: 'commands' as const, rev: room.rev, commands: [...room.spines.commands(room, traveler), ...listed, ...stock], hidden };
  }

  /** The Games that have a door: every one but those that say they are not listed. A refused Game's door is sealed. */
  private doors(): Loaded[] {
    return this.catalogue.games.filter((game) => game.def?.listed !== false);
  }

  /** The Room behind the door of the Game `id`: the one that is there, or a new one. */
  private door(id: string, tx: Transaction): Room | Refusal {
    const doors = this.doors();
    const game = doors.find((each) => each.id === id);
    if (game === undefined) return { kind: 'no-such-door', word: id, nearest: nearest(id, doors.map((each) => each.id)) };
    if (!game.accepted) return { kind: 'sealed', game: game.id, code: game.code };
    const spines = this.catalogue.hosts.get(game.id);
    if (spines === undefined) return { kind: 'not-built' };
    const many = game.def?.room?.many ?? spines.many;
    return (many ? undefined : [...this.live.values()].find((room) => room.game === game)) ?? this.open(game, spines, tx);
  }

  /**
   * Opens a Room of a Game: a join code no live Room has and no Game's id spells, its own generator, and state of its
   * own, a copy of the Game's. The copy can be made: the loader refuses a Game whose state `structuredClone` cannot copy.
   */
  private open(game: Loaded, spines: Host, tx: Transaction): Room {
    const code = joinCode(this.random, { has: (drawn) => this.live.has(drawn) || this.catalogue.games.some((each) => each.id.toUpperCase() === drawn) });
    const seed = Math.floor(this.random() * 2 ** 32);
    const place = this.places.get(game.id) ?? node({ id: game.id, type: 'game' }, this.realm);
    this.places.set(game.id, place);
    const room: Room = {
      node: node({ id: code, type: 'room', tags: [game.id] }, place),
      code,
      game,
      spines,
      state: structuredClone(game.def?.state),
      things: new Map(),
      sheet: this.sheetOf(game),
      carried: new Map(),
      once: new Set(),
      asked: new Map(),
      outcome: undefined,
      met: new Map(),
      queue: [],
      log: [],
      random: seeded(seed),
      rev: 0,
      present: new Map(),
    };
    this.live.set(code, room);
    tx.set(`room/${code}`, { game: game.id, seed, keep: game.keep });
    spines.start(room);
    return room;
  }

  /** Playing, where the traveler asked to play, the Game lets an arrival play and a seat is free; watching otherwise. */
  private seat(room: Room, as: 'play' | 'watch'): Presence {
    const [, seats = Infinity] = room.game.players ?? [];
    const playing = [...room.present.values()].filter((presence) => presence === 'playing').length;
    return as === 'watch' || room.game.answers?.enter.answer === 'watch' || playing >= seats ? 'watching' : 'playing';
  }

  /** Takes a traveler from the Room they are in to another, with what they carry: a question open for them there closes. A Room kept until empty ends when its last traveler goes. */
  private move(traveler: Traveler, to: Room, presence: Presence, tx: Transaction): void {
    const from = this.where.get(traveler);
    const carried = from?.carried.get(traveler.name) ?? {};
    if (from !== undefined) {
      from.present.delete(traveler);
      from.carried.delete(traveler.name);
      from.asked.delete(traveler.name);
      from.met.delete(traveler.name);
      from.rev += 1;
      if (from.present.size === 0 && from.game.keep === 'until-empty' && from !== this.hub) {
        this.live.delete(from.code);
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
