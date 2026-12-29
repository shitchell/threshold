import type { Act, Command } from '../../shared/commands';
import { joinCode } from '../../shared/ids';
import type { Catalogue } from '../boot';
import { ConfigError, setting } from '../config';
import { actions, intake, seat, status, type Row, type Unit, type Waiting } from '../dispatch';
import type { Loaded } from '../loader/judge';
import { nearest } from '../loader/nearest';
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
  /** The marks of what has applied once in this Room. */
  once: Set<string>;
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

  /** `random` is the Realm's generator: it draws each Room's join code and the seed of each Room's own generator. */
  constructor(
    private readonly realm: Node,
    private readonly catalogue: Catalogue,
    private readonly random: () => number,
    private readonly store: Store,
  ) {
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
   * where the Game has many Rooms at once, a new Room. Gives why not, or nothing once they are there.
   */
  enter(traveler: Traveler, to: string, as: 'play' | 'watch'): Refusal | undefined {
    const from = this.of(traveler);
    if (from !== this.hub) return { kind: 'no-such-command' };
    return this.store.transaction((tx) => {
      const room = this.live.get(to.toUpperCase()) ?? this.door(to, tx);
      if ('kind' in room) return room;
      if (room === from) return { kind: 'already-here' };
      this.move(traveler, room, this.seat(room, as), tx);
      return undefined;
    });
  }

  /** A traveler leaves the Room they are in and lands in the hub. Gives why not, or nothing once they are there. */
  leave(traveler: Traveler): Refusal | undefined {
    if (this.of(traveler) === this.hub) return { kind: 'no-such-command' };
    this.store.transaction((tx) => this.move(traveler, this.hub, 'playing', tx));
    return undefined;
  }

  /** Hands a traveler's act to their Room, where it waits its turn and runs as one unit; `ended` is told how that unit ended. */
  act(traveler: Traveler, act: Act, ended: (unit: Unit) => void): void {
    intake(this.of(traveler), { ...act, who: traveler }, this.store, ended);
  }

  view(traveler: Traveler) {
    const room = this.of(traveler);
    return { type: 'view' as const, rev: room.rev, blocks: [...room.spines.view(room, traveler), ...status(room, traveler)] };
  }

  /** The spines' commands, then the Game's actions, then the stock ones: in the hub `enter`, with `watch` after it to enter as a watcher; `leave` anywhere else. */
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
    const stock: Command[] = room === this.hub ? [enter] : [{ name: 'leave', label: 'leave', slots: [] }];
    return { type: 'commands' as const, rev: room.rev, commands: [...room.spines.commands(room, traveler), ...actions(room, traveler), ...stock] };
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
      once: new Set(),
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

  /** Takes a traveler from the Room they are in to another. A Room kept until empty ends when its last traveler goes. */
  private move(traveler: Traveler, to: Room, presence: Presence, tx: Transaction): void {
    const from = this.where.get(traveler);
    if (from !== undefined) {
      from.present.delete(traveler);
      from.rev += 1;
      if (from.present.size === 0 && from.game.keep === 'until-empty' && from !== this.hub) {
        this.live.delete(from.code);
        tx.delete(`room/${from.code}`);
        for (const key of this.store.keys(`room/${from.code}/`)) tx.delete(key);
      }
    }
    to.present.set(traveler, presence);
    if (presence === 'playing') seat(to, traveler);
    to.rev += 1;
    this.where.set(traveler, to);
    tx.set(`traveler/${traveler.name}`, { room: to.code, presence });
  }
}
