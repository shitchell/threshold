import type { Row } from '../dispatch/table';
import type { At, Kind, Opts, Value } from './kind';
import { kinds } from './kinds';
import { builtIn, type Definition, type Registry } from './registry';

/** What a sheet is made from: a Game's id, what it declares, and its answer on vitality where the loader gave one. */
export interface Declares {
  readonly id: string;
  readonly def?: { metrics?: Record<string, { kind: string; opts: Opts }>; hud?: Record<string, unknown>; core?: { vitality?: unknown } } | undefined;
  readonly answers?: { vitality: { answer: unknown } } | undefined;
  /** How long its Room is kept: health is real by default where that is `forever`, and borrowed otherwise. */
  readonly keep?: string | undefined;
}

/** One metric as one Game uses it: under which name, of which kind, and where each traveler's value of it is kept. */
export interface Entry {
  /** The name the Game's rules read and write it by. */
  readonly name: string;
  readonly kind: Kind;
  readonly definition: Definition;
  /** In the Room, gone when it ends; or on the traveler, who carries it from Room to Room. */
  readonly where: 'room' | 'traveler';
  /** What the value is kept under, there. */
  readonly key: string;
  readonly at: At;
  /** What it holds at first, as stored. */
  readonly start: Value;
  /** Made at its start for a traveler who takes a seat and has none; otherwise it is there once something has written it. */
  readonly made: boolean;
  /** What a traveler who has none reads. */
  readonly absent?: Value;
  readonly visible: 'everyone' | 'owner';
  readonly renew?: 'round';
  /** Whether it is a HUD module of this Game, and what the Game's `hud` says of that module. */
  readonly shows: boolean;
  readonly module?: unknown;
}

/**
 * The metrics of one Game, by the names its rules use, in the order of its HUD: health, what it declares, `score`,
 * `height`. A name that is not here is a metric the Game neither owns nor shares.
 */
export interface Sheet {
  readonly game: string;
  /** Whether health matters here: the Game's answer on vitality is other than `na`. */
  readonly vital: boolean;
  /** The Game's own scale of health: what full is, in its units. */
  readonly ceiling: number;
  readonly entries: ReadonlyMap<string, Entry>;
}

/** What each traveler's carried values are kept in, by the traveler's id: one record a traveler, by each metric's key. */
export type Carried = Map<string, Record<string, Value>>;

/**
 * Why a Game's metrics cannot be declared, one line for each that cannot: a built-in's name, a kind there is none of,
 * options its kind does not take. None, where they all can.
 */
export function faults(metrics: Record<string, { kind: string; opts: Opts }> = {}): string[] {
  return Object.entries(metrics).flatMap(([name, { kind, opts }]) => {
    if (builtIn(name)) return [`metrics.${name}: ${name} is built in — a Game uses it and declares none`];
    const fault = kinds.has(kind) ? kinds.get(kind)?.check(opts) : `there is no kind of metric called ${kind}`;
    return fault === undefined ? [] : [`metrics.${name}: ${fault}`];
  });
}

/**
 * The sheet of a Game, each of its metrics declared in the Realm's registry: its own as `<game>:<name>`, a shared one
 * under the name and kind it asks for. Health is read and written on the Game's own scale, its `ceiling`. Where it
 * matters it is real or borrowed (ARCHITECTURE.md 4.8), as the Game's `mode` says, and by default real where the Room is
 * kept forever: real health is the traveler's one, carried from Room to Room; borrowed health is a value of the Room,
 * which starts at the ceiling and is never written back. It says nothing of the decimals a number is read at: a Room
 * reads it through `readAt`.
 */
export function sheet(game: Declares, registry: Registry): Sheet {
  const { metrics = {}, hud = {}, core } = game.def ?? {};
  const vitality = game.answers?.vitality.answer ?? core?.vitality ?? 'na';
  const written = typeof vitality === 'object' && vitality !== null ? (vitality as { ceiling?: number; mode?: string }) : {};
  const vital = vitality !== 'na';
  const borrowed = vital && (written.mode ?? (game.keep === 'forever' ? 'real' : 'borrowed')) === 'borrowed';
  const builtin = (name: string, more: Pick<Entry, 'where' | 'made' | 'shows'> & Partial<Entry>): Entry => {
    const definition = registry.find(name) as Definition;
    const kind = kinds.get(definition.kind) as Kind;
    return { name, kind, definition, key: definition.key, at: {}, start: kind.start, visible: 'everyone', module: hud[name], ...more };
  };

  const entries = new Map<string, Entry>();
  const full = kinds.get('bounded')?.start as Value;
  entries.set('health', builtin('health', { ...(borrowed ? { where: 'room', key: 'health' } : { where: 'traveler', absent: full }), made: vital, shows: vital, at: { ceiling: written.ceiling } }));
  for (const [name, { kind: kindName, opts }] of Object.entries(metrics)) {
    const kind = kinds.get(kindName);
    if (kind === undefined || builtIn(name) || name === 'score') continue;
    const scope = opts.scope ?? 'room';
    const definition = registry.declare({ game: game.id, name, kind: kindName, scope });
    const at = { range: opts.range };
    const start = opts.start === undefined ? kind.start : kind.set(opts.start, at);
    entries.set(name, {
      name,
      kind,
      definition,
      where: scope === 'room' ? 'room' : 'traveler',
      key: scope === 'room' ? name : definition.key,
      at,
      start: typeof start === 'object' ? kind.start : start,
      made: true,
      visible: opts.visible ?? 'everyone',
      ...(opts.renew === undefined ? {} : { renew: opts.renew }),
      shows: true,
      module: hud[name],
    });
  }
  entries.set('score', builtin('score', { where: 'room', made: false, shows: true }));
  entries.set('height', builtin('height', { where: 'traveler', made: false, shows: true }));
  return { game: game.id, vital, ceiling: written.ceiling ?? (kinds.get('bounded')?.read(full, {}) as number), entries };
}

/** Each sheet as it is read at each count of decimals: one sheet for one count, so an entry of it is the same entry however often it is asked for. */
const reading = new WeakMap<Sheet, Map<number, Sheet>>();

/**
 * A Game's sheet as a Room reads it now: `decimals` is what a number read from any of its metrics is brought to — the
 * setting `metricDecimals` as it is at the Room's node at this read, so nothing made once for a Game keeps its value —
 * and none where it is below zero.
 */
export function readAt(sheet: Sheet, decimals: number): Sheet {
  if (decimals < 0) return sheet;
  const kept = Math.min(decimals, 100);
  const known = reading.get(sheet) ?? new Map<number, Sheet>();
  reading.set(sheet, known);
  const read = known.get(kept) ?? { ...sheet, entries: new Map([...sheet.entries].map(([name, entry]) => [name, { ...entry, at: { ...entry.at, decimals: kept } }])) };
  known.set(kept, read);
  return read;
}

/** What a traveler who takes a seat is given, there: each metric made at a seat, at its start. */
export function made(sheet: Sheet, where: Entry['where']): Record<string, Value> {
  return Object.fromEntries([...sheet.entries.values()].flatMap((entry) => (entry.where === where && entry.made ? [[entry.key, entry.start]] : [])));
}

/**
 * A thing as the Game reads it: what the Room keeps for it, and for a traveler each value the Room keeps for them and
 * each they carry that the Game uses, under the Game's name for it and in the Game's units, as its kind reads it. A value they do not hold reads as its metric says a
 * traveler without one reads — health, as full — or is left out; with `held` alone, it is always left out.
 */
export function read(sheet: Sheet, carried: ReadonlyMap<string, Record<string, Value>>, row: Row, held = false): Row {
  if (row.kind !== 'traveler') return row;
  const kept = carried.get(row.name) ?? {};
  const values: Record<string, Value> = { ...row.values };
  for (const entry of sheet.entries.values()) {
    const stored = entry.where === 'room' ? row.values[entry.key] : (kept[entry.key] ?? (held ? undefined : entry.absent));
    if (stored !== undefined) values[entry.name] = entry.kind.read(stored, entry.at);
  }
  return { ...row, values };
}

/** Each metric marked `renew: 'round'` is back at its start, for every traveler. The spine that counts rounds calls it at each new one. */
export function renew(sheet: Sheet, held: { things: Map<string, Row>; carried: Carried }): void {
  for (const entry of sheet.entries.values()) {
    if (entry.renew !== 'round') continue;
    if (entry.where === 'traveler') for (const record of held.carried.values()) record[entry.key] = entry.start;
    else for (const row of held.things.values()) if (row.kind === 'traveler') row.values[entry.key] = entry.start;
  }
}
