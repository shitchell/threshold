import type { Dimension } from '../../shared/units';
import type { Ended } from '../dispatch/records';
import type { Held, Row } from '../dispatch/table';
import { refused, type At, type Refused, type Value } from './kind';
import type { Entry, Sheet } from './sheet';

/** How a write to a metric ended, with what the value was and what it is, in the Game's units, and how such an amount is shown. */
export interface Moved extends Ended {
  from?: Value;
  to?: Value;
  /** What the amounts measure, where they are a quantity: a viewer is shown them in their own units. */
  unit?: Dimension;
  /** The decimals a display keeps of them, where they were translated to the Game's own scale. */
  decimals?: number;
}

/** What an effect calls to move a thing's value for a metric, in what its batch holds. */
export interface Metrics {
  /** Moves a number by an amount; a negative amount spends, and a budget that does not hold it fails. */
  add(held: Held, thing: Row | undefined, metric: string, by: unknown): Moved;
  /** Puts a value of the metric's own type in place of the one held. */
  set(held: Held, thing: Row | undefined, metric: string, value: unknown): Moved;
}

/**
 * What a metric's kind is told where a value of it is written, and where one that was written is read back through
 * the kind: the built-in `score` takes an amount that is not whole where `scoreFraction` keeps one; no other metric
 * is told so.
 */
export const atOf = (entry: Entry, scoreFraction: boolean): At => (scoreFraction && entry.definition.id === 'score' ? { ...entry.at, fraction: true } : entry.at);

/**
 * The one way a Game's effects write a metric: by a name of the Game's sheet, through the metric's kind, into the Room
 * or into what the traveler carries.
 * - not applicable: the thing is not there (`no-such-thing`), or it is no traveler and holds no such value (`no-such-metric`).
 * - failed: the Game neither owns the metric nor shares it (`not-yours`); the kind refuses the write — a value of
 *   another type or an operation it has none of (`wrong-type`), a fraction of a whole number (`not-whole`), a spend a
 *   budget does not hold (`empty-budget`).
 * - applied: otherwise (`written`).
 */
export function writer(sheet: Sheet, decimals: number, scoreFraction: boolean): Metrics {
  const at = (entry: Entry): At => atOf(entry, scoreFraction);

  const move = (held: Held, thing: Row | undefined, metric: string, next: (entry: Entry, stored: Value) => Value | Refused): Moved => {
    if (thing === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing' };
    const entry = sheet.entries.get(metric);
    if (entry === undefined) return { outcome: 'failed', reason: 'not-yours' };
    const holds = entry.where === 'room' ? thing.values : thing.kind === 'traveler' ? held.carried.get(thing.name) : undefined;
    const stored = holds?.[entry.key] ?? (thing.kind === 'traveler' ? (entry.absent ?? entry.start) : undefined);
    if (holds === undefined || stored === undefined) return { outcome: 'not-applicable', reason: 'no-such-metric' };

    const { unit, of } = entry.kind.shown(stored, entry.at);
    const show = { ...(unit === undefined ? {} : { unit }), ...(of === undefined ? {} : { decimals }) };
    const from = entry.kind.read(stored, entry.at);
    const ended = next(entry, stored);
    if (refused(ended)) return { outcome: 'failed', reason: ended.failed, from, ...show };
    holds[entry.key] = ended;
    return { outcome: 'applied', reason: 'written', from, to: entry.kind.read(ended, entry.at), ...show };
  };

  return {
    add: (held, thing, metric, by) =>
      move(held, thing, metric, (entry, stored) =>
        entry.kind.add === undefined || typeof stored !== 'number' || typeof by !== 'number' || !Number.isFinite(by) ? { failed: 'wrong-type' } : entry.kind.add(stored, by, at(entry)),
      ),
    set: (held, thing, metric, value) => move(held, thing, metric, (entry) => entry.kind.set(value, at(entry))),
  };
}
