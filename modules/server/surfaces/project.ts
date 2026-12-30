import { isDeepStrictEqual } from 'node:util';
import type { Command } from '../../shared/commands';
import type { Block } from '../../shared/view';
import { setting } from '../config';
import { question, told, type Hidden, type Recorded, type Unit } from '../dispatch';
import { status } from '../metrics';
import type { Room } from '../rooms';
import type { Told, Traveler } from '../sessions';
import { stagesOf, type Surface } from './roles';

/** A command list, as the wire carries it. */
export type Offered = {
  type: 'commands';
  rev: number;
  commands: Command[];
  hidden?: Hidden[];
};

/** The one command a companion is offered. */
const TAKEOVER: Command = { name: 'takeover', label: 'takeover', slots: [] };

/** The sealed changes each Room holds back: everyone but their actor is yet to be told them. In the order they applied. */
const held = new WeakMap<Room, Recorded[]>();
/** The sealed changes each unit released. */
const released = new WeakMap<Unit, Recorded[]>();
/** The units whose sealed changes and releases are taken in. */
const taken = new WeakSet<Unit>();

/** Takes in what one unit sealed and released, once: a unit that was refused sealed nothing. */
function take(room: Room, unit: Unit): void {
  if (taken.has(unit)) return;
  taken.add(unit);
  if (!unit.accepted) return;
  const waiting = [...(held.get(room) ?? []), ...told(unit).filter((record) => record.sealed !== undefined && record.only === undefined)];
  released.set(unit, unit.releases === true ? waiting : []);
  held.set(room, unit.releases === true ? [] : waiting);
}

/** Takes in every unit the Room's log holds that is not taken in yet, in the order they ran, and then `unit`. */
function settle(room: Room, unit?: Unit): void {
  let from = room.log.length;
  while (from > 0 && !taken.has(room.log[from - 1] as Unit)) from -= 1;
  for (const each of room.log.slice(from)) take(room, each);
  if (unit !== undefined) take(room, unit);
}

/**
 * The traveler who alone may see what an effect moved: whose value it is, where the Game marks that metric
 * `visible: 'owner'`. An effect that moves a metric records whose and which.
 */
function owner(room: Room, { data }: Recorded): string | undefined {
  const { who, metric } = data;
  if (typeof who !== 'string' || typeof metric !== 'string') return undefined;
  const metrics = room.game.def?.metrics ?? {};
  return Object.hasOwn(metrics, metric) && metrics[metric]?.opts.visible === 'owner' ? who : undefined;
}

/**
 * The Room as one traveler may read it, or as nobody may: the public view. A value that a sealed change moved is as it
 * was before, for everyone but the actor of that change; a metric marked `visible: 'owner'` is held by its owner
 * alone, in the Room and in what they carry.
 */
function readBy(room: Room, whose: Traveler | undefined): Room {
  const owned = [...room.sheet.entries.values()].filter((entry) => entry.visible === 'owner');
  const before = new Map<string, Record<string, number | boolean>>();
  for (const { sealed, outcome, data } of held.get(room) ?? []) {
    const { who, metric, from } = data;
    if (sealed === whose?.name || outcome !== 'applied' || typeof who !== 'string' || typeof metric !== 'string') continue;
    if (typeof from !== 'number' && typeof from !== 'boolean') continue;
    const was = before.get(who) ?? {};
    if (!Object.hasOwn(was, metric)) was[metric] = from;
    before.set(who, was);
  }
  if (owned.length === 0 && before.size === 0) return room;
  const things = new Map(
    [...room.things].map(([id, row]) => {
      const values = { ...row.values, ...before.get(row.name) };
      if (id !== whose?.name) for (const { where, key } of owned) if (where === 'room') delete values[key];
      return [id, { ...row, values }] as const;
    }),
  );
  const carried = new Map(
    [...room.carried].map(([id, record]) => {
      const kept = { ...record };
      if (id !== whose?.name) for (const { where, key } of owned) if (where === 'traveler') delete kept[key];
      return [id, kept] as const;
    }),
  );
  return { ...room, things, carried };
}

/**
 * What one surface is told of a Room: the events of a unit, the view, and the commands. This is the only code that
 * knows a line said to one traveler, a metric marked `visible: 'owner'`, a change a spine sealed, and which surface
 * shows the public view — so no two surfaces disagree about who sees what.
 *
 * - A line said to one traveler, and a change to a metric only its owner may see, reach that traveler's surfaces.
 * - A sealed change reaches its actor's surfaces at once; every other surface is told it by the unit that releases the
 *   Room's sealed changes, and until then reads the value as it was. What the Room holds is changed at once.
 * - A stage is shown the public view and nothing else. A traveler's own surface is shown their view, with the public
 *   view where its setting says so: a text surface always; any other by what it says itself, or else by the setting
 *   `publicView`. One that does not show it is shown the blocks the public view does not hold.
 * - A companion is offered `takeover` alone: every command of its session is hidden behind why. A stage is offered none.
 */
export function project(room: Room, surface: Surface) {
  const { traveler } = surface;
  const mine = (id: string | undefined) => id !== undefined && id === traveler?.name;
  const may = (record: Recorded) => {
    const owned = owner(room, record);
    return (record.only === undefined || mine(record.only)) && (owned === undefined || mine(owned));
  };
  const showsPublic = () => {
    if (surface.kind !== 'browser') return true;
    if (surface.publicView !== undefined) return surface.publicView;
    const set = setting(room.node, 'publicView');
    return set === 'on' || (set === 'auto' && stagesOf(room).length === 0);
  };

  return {
    /** An event for each effect of a unit this surface may be told now, in order: first what the unit released. */
    events(unit: Unit): Told[] {
      settle(room, unit);
      const event = (record: Recorded, audience: 'you' | 'room'): Told => ({
        type: 'event',
        rev: unit.rev,
        time: room.time(),
        kind: record.effect,
        audience,
        data: { ...record.data, outcome: record.outcome, reason: record.reason },
        ...(record.words === undefined ? {} : { words: record.words }),
      });
      const open = (record: Recorded) => record.only === undefined && record.sealed === undefined && owner(room, record) === undefined;
      const late = (released.get(unit) ?? []).filter((record) => may(record) && !mine(record.sealed));
      const now = told(unit).filter((record) => may(record) && (record.sealed === undefined || record.only !== undefined || mine(record.sealed)));
      return [...late.map((record) => event(record, 'room')), ...now.map((record) => event(record, open(record) ? 'room' : 'you'))];
    },

    /** The view: the spines' blocks, then for a traveler their own values, the result once the Room has one, and their open question. */
    view() {
      settle(room);
      const result: Block[] = room.outcome === undefined ? [] : [{ kind: 'result', outcome: room.outcome }];
      const open = readBy(room, undefined);
      const shared = [...room.spines.view(open, undefined), ...result];
      if (traveler === undefined) return { type: 'view' as const, rev: room.rev, blocks: shared };
      const read = readBy(room, traveler);
      const whole = [...room.spines.view(read, traveler), ...status(read, traveler), ...result, ...question(read, traveler)];
      return { type: 'view' as const, rev: room.rev, blocks: showsPublic() ? whole : whole.filter((block) => !shared.some((each) => isDeepStrictEqual(each, block))) };
    },

    /** The commands, given what the surface's session may send now. */
    commands(possible: (whose: Traveler) => Offered): Offered {
      if (traveler === undefined) return { type: 'commands', rev: room.rev, commands: [] };
      const all = possible(traveler);
      if (surface.role !== 'companion') return all;
      const hidden = [...all.commands, ...(all.hidden ?? [])].map(({ name, label, slots }) => ({ name, label, slots, reason: { kind: 'not-primary', surface: 'companion' } }));
      return { type: 'commands', rev: all.rev, commands: [TAKEOVER], hidden };
    },
  };
}
