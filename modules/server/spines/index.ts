import { existsSync } from 'node:fs';
import type { Act, Command } from '../../shared/commands';
import type { Block } from '../../shared/view';
import type { Loaded, Reason } from '../loader/judge';
import type { Def } from '../loader/shape';
import type { Room } from '../rooms';
import type { Traveler } from '../sessions';
import type { SpineAnswers } from './answers';

/** What a surface sent: the body of an `act`, and whose it is. */
export type Input = Act & { who: Traveler };

/** An action as it is raised: its name, who it is about, and what it carries. */
export interface Raised {
  name: string;
  who?: Traveler;
  data?: Record<string, unknown>;
  /** What its batch does is sealed: one traveler is told at once — whose value it moved, or whom it is about (the setting `sealedToldTo`) — and everyone else once an action releases. */
  sealed?: true;
  /** Once its batch has applied, the Room's sealed changes are released: everyone is told them. */
  releases?: true;
}

/** What a spine's flow adds to what a rule reads, now. */
export interface Moment {
  /** The round that runs, counted from 0. */
  round: number;
  /** The id of the step that runs; '' outside one. */
  step: string;
  /** This round's entry of `each`. */
  entry: unknown;
  /** The seconds left on the running clock for whom the action is about; Infinity with no clock. */
  left: number;
  /** The rules of what runs now, which answer an action before the Game's `on`: a step's own. `label` is what the log knows them by. */
  on?: { label: string; rules: Record<string, unknown> };
  /** The meanings of what runs now, which say what an item confers before the Game's `interpret` does: a step's own. */
  interpret?: Record<string, unknown>;
}

/** One clock a spine's flow needs running, as data: `token` tells it from a clock of the same name asked for before. */
export interface Timed {
  name: string;
  token: number;
  ms: number;
  /** How much later it starts: the allowance of whom it waits for. */
  late: number;
  raised: Raised;
}

/** One effect, as data. */
export interface Effect {
  readonly effect: string;
}

/** One batch as it ended: the action it ran for, and the effects that applied. */
export interface Batch {
  action: Raised;
  applied: readonly Effect[];
}

/**
 * A spine's server half: one built-in piece that brings a Game its flow. It keeps nothing itself: what it knows of a
 * Room is in that Room. A spine is one folder here, named as a Game names it (`rounds`, or a world's `kind`), whose
 * `index.ts` default-exports this.
 */
export interface Spine {
  /** Its six core answers, with `WRITE IT` where the Game must say. */
  readonly answers: SpineAnswers;
  /** Its load-time checks: each reason refuses the Game. */
  validate(def: Def): Reason[];
  /** Starts its flow and its clocks in a Room that has just opened. */
  start(room: Room): void;
  /** The names of what a surface of this traveler may send it now. */
  inputs(room: Room, traveler: Traveler): string[];
  /** What one input means: the actions it raises. */
  handle(room: Room, input: Input): Raised[];
  /** What it does by itself about an action it raised, as effects, before any `on` rule adds. */
  own(room: Room, action: Raised): Effect[];
  /** Its reactions to a batch, as follow-ons: a step or a turn ending, a creature's answer, `resolve`. */
  after(room: Room, batch: Batch): Raised[];
  /** Its blocks of what this traveler is shown; with no traveler, of the public view. */
  view(room: Room, traveler: Traveler | undefined): Block[];
  /** Its commands possible now for this traveler. */
  commands(room: Room, traveler: Traveler): Command[];
  /** What its flow adds to the context of a rule that answers an action about the traveler of this name. A spine with no flow of rounds or turns has none. */
  now?(room: Room, who: string | undefined): Moment;
  /**
   * The clocks its flow needs running now. A spine starts and stops no clock itself: it says them here, from what the
   * Room holds, and the Room brings its clocks in line once a unit has ended — so a unit that is undone leaves them as they ran.
   */
  clocks?(room: Room): Timed[];
  /** What it raises once a traveler has gone away or has left the Room: whatever waited for them alone waits no longer. */
  gone?(room: Room): Raised[];
  /** Whether it holds this traveler out of what runs now: they have a seat and watch until its next round, and until then use no action of the Game, as one who watches uses none. */
  out?(room: Room, traveler: Traveler): boolean;
}

/** The spines of one Game, called as one: its world first, then `rounds` or `turns`. */
export interface Host {
  readonly spines: readonly Spine[];
  /** Whether the Game has several Rooms at once, where its `room.many` does not say. */
  readonly many: boolean;
  /** Whether one who comes to play after play began takes a seat, to be held out by the spine until its next round; otherwise they watch. */
  readonly late: boolean;
  start(room: Room): void;
  /** What the spine that takes this input raises; nothing at all when no spine takes it now. */
  handle(room: Room, input: Input): Raised[] | undefined;
  own(room: Room, action: Raised): Effect[];
  after(room: Room, batch: Batch): Raised[];
  view(room: Room, traveler: Traveler | undefined): Block[];
  commands(room: Room, traveler: Traveler): Command[];
  now(room: Room, who: string | undefined): Moment;
  clocks(room: Room): Timed[];
  gone(room: Room): Raised[];
  out(room: Room, traveler: Traveler): boolean;
}

/** The host of a loaded Game's spines, or nothing while one of them has no server half. */
export async function host(game: Loaded): Promise<Host | undefined> {
  const spines: Spine[] = [];
  for (const name of game.spine?.split(' + ') ?? []) {
    const file = new URL(`./${name}/index.ts`, import.meta.url);
    if (!existsSync(file)) return undefined;
    spines.push(((await import(file.href)) as { default: Spine }).default);
  }
  const [first] = spines;
  if (first === undefined) return undefined;

  return {
    spines,
    many: first.answers.many,
    late: spines.some((spine) => spine.answers.late === true),
    start: (room) => spines.forEach((spine) => spine.start(room)),
    handle: (room, input) => spines.find((spine) => spine.inputs(room, input.who).includes(input.name))?.handle(room, input),
    own: (room, action) => spines.flatMap((spine) => spine.own(room, action)),
    after: (room, batch) => spines.flatMap((spine) => spine.after(room, batch)),
    view: (room, traveler) => spines.flatMap((spine) => spine.view(room, traveler)),
    commands: (room, traveler) => spines.flatMap((spine) => spine.commands(room, traveler)),
    now: (room, who) => spines.find((spine) => spine.now !== undefined)?.now?.(room, who) ?? { round: 0, step: '', entry: undefined, left: Infinity },
    clocks: (room) => spines.flatMap((spine) => spine.clocks?.(room) ?? []),
    gone: (room) => spines.flatMap((spine) => spine.gone?.(room) ?? []),
    out: (room, traveler) => spines.some((spine) => spine.out?.(room, traveler) === true),
  };
}
