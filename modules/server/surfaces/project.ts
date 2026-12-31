import { isDeepStrictEqual } from 'node:util';
import type { Both, Command } from '../../shared/commands';
import { travelerId } from '../../shared/ids';
import type { Block } from '../../shared/view';
import { setting } from '../config';
import { question, told, type Hidden, type Recorded, type Unit } from '../dispatch';
import { inventoryBlock } from '../items/stock';
import { atOf, status, type Entry, type Value } from '../metrics';
import { wordNamingBoth, type Room } from '../rooms';
import type { Told, Traveler } from '../sessions';
import { stagesOf, type Surface } from './roles';

/** A command list, as the wire carries it: with the commands, how a word that names both a traveler and another thing is taken where the list was made. */
export type Offered = {
  type: 'commands';
  rev: number;
  wordNamingBoth: Both;
  commands: Command[];
  hidden?: Hidden[];
};

/** The one command a companion is offered. */
const TAKEOVER: Command = { name: 'takeover', label: 'takeover', slots: [] };

/** The changes each Room holds back, in the order they applied: what a spine sealed, each open change to a value one of those still hides, and what an elimination did that one of those brought about. */
const held = new WeakMap<Room, Recorded[]>();
/** Each change that is or was held back, with the one traveler who is told it at once: nobody, where there is no such one. */
const toldTo = new WeakMap<Recorded, string | undefined>();
/** The held changes each unit released. */
const released = new WeakMap<Unit, Recorded[]>();
/** The units whose sealed changes and releases are taken in. */
const taken = new WeakSet<Unit>();

/** Whether two changes moved one value: the same metric of the same thing. */
const same = (one: Recorded) => (other: Recorded) => typeof one.data.metric === 'string' && one.data.who === other.data.who && one.data.metric === other.data.metric;

/**
 * Whom a sealed change is told at once, by the setting `sealedToldTo`: the traveler whose value it moved — its actor,
 * where it moved no traveler's — or its actor, whoever's value it moved.
 */
function first(room: Room, { data, sealed }: Recorded): string | undefined {
  const theirs = setting(room.node, 'sealedToldTo') === 'owner' && typeof data.who === 'string' && room.things.has(travelerId(data.who));
  return theirs ? (data.who as string) : sealed;
}

/**
 * Takes in what one unit sealed and released, once: a unit that was refused sealed nothing. An open change to a value
 * that a held change still hides is, by the setting `openChangeUnderSeal`, held with it — told at once to whoever the
 * held changes of that value hide nothing from — or releases the held changes of that one value. A sealed change to
 * such a value is held as that open one is: told at once to the one `sealedToldTo` names only where the held changes
 * of that value hide nothing from them, and otherwise to nobody. What an elimination does that a held change brought
 * about — `eliminate` at no health, after the write that took the last of it; what `on.eliminate` adds, after a rule's
 * own `eliminate` — is, by the setting `eliminationUnderSeal`, told as that change is: held with it, and told at once
 * to whoever was told that change — or releases that change, with the held changes of the value it moved.
 */
function take(room: Room, unit: Unit): void {
  if (taken.has(unit)) return;
  taken.add(unit);
  if (!unit.accepted) return;
  const waiting = [...(held.get(room) ?? [])];
  const freed = new Set<Recorded>();
  for (const record of told(unit)) {
    if (record.only !== undefined) continue;
    const still = () => waiting.filter((each) => !freed.has(each));
    const cause = still().filter((each) => each === record.after);
    const releases = cause.length > 0 && setting(room.node, 'eliminationUnderSeal') === 'releases';
    if (releases) for (const each of still()) if (cause.includes(each) || cause.some((one) => same(one)(each))) freed.add(each);
    const under = releases ? [] : cause;
    const hidden = [...under, ...still().filter(same(record))];
    if (record.sealed === undefined && under.length === 0) {
      if (hidden.length === 0) continue;
      if (setting(room.node, 'openChangeUnderSeal') === 'releases') {
        for (const each of hidden) freed.add(each);
        continue;
      }
    }
    const [to, ...others] = new Set([...hidden.map((each) => toldTo.get(each)), ...(record.sealed === undefined ? [] : [first(room, record)])]);
    toldTo.set(record, others.length === 0 ? to : undefined);
    waiting.push(record);
  }
  released.set(unit, unit.releases === true ? waiting : waiting.filter((each) => freed.has(each)));
  held.set(room, unit.releases === true ? [] : waiting.filter((each) => !freed.has(each)));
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
 * The Room as one traveler may read it, or as nobody may: the public view. A value that a held change moved — one the
 * Room keeps, or one a traveler carries — is as it was before, for everyone but whoever that change was told at once: a
 * value that is there only once something has written it, and was as one never written reads, is not there. What it was
 * is read back through the metric's kind, which is told what the writer of that value was told: a score that held a
 * fraction is held as that fraction. A metric marked `visible: 'owner'` is held by its owner alone, in the Room and in
 * what they carry.
 */
function readBy(room: Room, whose: Traveler | undefined): Room {
  const owned = [...room.sheet.entries.values()].filter((entry) => entry.visible === 'owner');
  const scoreFraction = setting(room.node, 'scoreFraction') === 'kept';
  const before = new Map<string, Map<Entry, Value>>();
  for (const record of held.get(room) ?? []) {
    const { who, metric, from } = record.data;
    if ((whose !== undefined && toldTo.get(record) === whose.name) || record.outcome !== 'applied' || typeof who !== 'string' || typeof metric !== 'string') continue;
    const entry = room.sheet.entries.get(metric);
    const stored = entry?.kind.set(from, atOf(entry, scoreFraction));
    if (entry === undefined || stored === undefined || typeof stored === 'object') continue;
    const was = before.get(who) ?? new Map<Entry, Value>();
    if (!was.has(entry)) was.set(entry, stored);
    before.set(who, was);
  }
  if (owned.length === 0 && before.size === 0) return room;
  const kept = (name: string | undefined, values: Record<string, Value>, where: Entry['where']) => {
    const read = { ...values };
    for (const [entry, stored] of (name === undefined ? undefined : before.get(name)) ?? []) {
      if (entry.where !== where) continue;
      if (!entry.made && stored === (entry.absent ?? entry.start)) delete read[entry.key];
      else read[entry.key] = stored;
    }
    if (name === undefined || name !== whose?.name) for (const entry of owned) if (entry.where === where) delete read[entry.key];
    return read;
  };
  const things = new Map([...room.things].map(([id, row]) => [id, { ...row, values: kept(row.kind === 'traveler' ? row.name : undefined, row.values, 'room') }] as const));
  const carried = new Map([...room.carried].map(([id, record]) => [id, kept(id, record, 'traveler')] as const));
  return { ...room, things, carried };
}

/**
 * What one surface is told of a Room: the events of a unit, the view, and the commands. This is the only code that
 * knows a line said to one traveler, a metric marked `visible: 'owner'`, a change a spine sealed, and which surface
 * shows the public view — so no two surfaces disagree about who sees what.
 *
 * - A line said to one traveler, and a change to a metric only its owner may see, reach that traveler's surfaces.
 * - A sealed change reaches at once the surfaces of one traveler — whose value it moved, or who acted: the setting
 *   `sealedToldTo` — and every other surface is told it by the unit that releases the Room's sealed changes, and until
 *   then reads the value as it was. What the Room holds is changed at once.
 * - No surface is told, by an event or by its view, a value a seal hides from it, and no event disagrees with the
 *   view: an open change to such a value is held with the seal, or releases it (the setting `openChangeUnderSeal`),
 *   and a sealed change to it is told at once to nobody the seal hides it from. An elimination that a held change
 *   brought about is told as that change is, or releases it (the setting `eliminationUnderSeal`).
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
      const open = (record: Recorded) => record.only === undefined && !toldTo.has(record) && owner(room, record) === undefined;
      const late = (released.get(unit) ?? []).filter((record) => may(record) && !mine(toldTo.get(record)));
      const now = told(unit).filter((record) => may(record) && (!toldTo.has(record) || mine(toldTo.get(record))));
      return [...late.map((record) => event(record, 'room')), ...now.map((record) => event(record, open(record) ? 'room' : 'you'))];
    },

    /** The view: the spines' blocks, then for a traveler their own values and what they carry, the result once the Room has one, and their open question. */
    view() {
      settle(room);
      const result: Block[] = room.outcome === undefined ? [] : [{ kind: 'result', outcome: room.outcome }];
      const open = readBy(room, undefined);
      const shared = [...room.spines.view(open, undefined), ...result];
      if (traveler === undefined) return { type: 'view' as const, rev: room.rev, blocks: shared };
      const read = readBy(room, traveler);
      const whole = [...room.spines.view(read, traveler), ...status(read, traveler), inventoryBlock(room, traveler.name), ...result, ...question(read, traveler)];
      return { type: 'view' as const, rev: room.rev, blocks: showsPublic() ? whole : whole.filter((block) => !shared.some((each) => isDeepStrictEqual(each, block))) };
    },

    /** The commands, given what the surface's session may send now. */
    commands(possible: (whose: Traveler) => Offered): Offered {
      if (traveler === undefined) return { type: 'commands', rev: room.rev, wordNamingBoth: wordNamingBoth(room), commands: [] };
      const all = possible(traveler);
      if (surface.role !== 'companion') return all;
      const hidden = [...all.commands, ...(all.hidden ?? [])].map(({ name, label, slots }) => ({ name, label, slots, reason: { kind: 'not-primary', surface: 'companion' } }));
      return { type: 'commands', rev: all.rev, wordNamingBoth: all.wordNamingBoth, commands: [TAKEOVER], hidden };
    },
  };
}
