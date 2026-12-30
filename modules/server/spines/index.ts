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
  /** What its batch does is sealed: whom it is about is told at once, and everyone else once an action releases. */
  sealed?: true;
  /** Once its batch has applied, the Room's sealed changes are released: everyone is told them. */
  releases?: true;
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
}

/** The spines of one Game, called as one: its world first, then `rounds` or `turns`. */
export interface Host {
  readonly spines: readonly Spine[];
  /** Whether the Game has several Rooms at once, where its `room.many` does not say. */
  readonly many: boolean;
  start(room: Room): void;
  /** What the spine that takes this input raises; nothing at all when no spine takes it now. */
  handle(room: Room, input: Input): Raised[] | undefined;
  own(room: Room, action: Raised): Effect[];
  after(room: Room, batch: Batch): Raised[];
  view(room: Room, traveler: Traveler | undefined): Block[];
  commands(room: Room, traveler: Traveler): Command[];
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
    start: (room) => spines.forEach((spine) => spine.start(room)),
    handle: (room, input) => spines.find((spine) => spine.inputs(room, input.who).includes(input.name))?.handle(room, input),
    own: (room, action) => spines.flatMap((spine) => spine.own(room, action)),
    after: (room, batch) => spines.flatMap((spine) => spine.after(room, batch)),
    view: (room, traveler) => spines.flatMap((spine) => spine.view(room, traveler)),
    commands: (room, traveler) => spines.flatMap((spine) => spine.commands(room, traveler)),
  };
}
