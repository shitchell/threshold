import type { Ended } from './records';
import { unwritten, type Row, type Value } from './table';

/** How a write to a metric ended, with what the value was and what it is. */
export interface Moved extends Ended {
  from?: Value;
  to?: Value;
}

/** What an effect calls to move a thing's value for a metric. A thing that is not there, or has no such metric, is not applicable. */
export interface Metrics {
  /** Moves a number by an amount; a negative amount spends, and a budget that does not hold it fails. */
  add(thing: Row | undefined, metric: string, by: unknown): Moved;
  /** Puts a value of the metric's own type in place of the one held. */
  set(thing: Row | undefined, metric: string, value: unknown): Moved;
}

/**
 * The metrics of one Room, held in the Room: `score`, which every Room keeps for each traveler, and what the Game
 * declares — a count, a budget, which cannot go below zero, or a flag.
 */
export function roomMetrics(declared: Record<string, { kind: string }> = {}): Metrics {
  const kindOf = (metric: string) => (metric === 'score' ? 'count' : Object.hasOwn(declared, metric) ? declared[metric]?.kind : undefined);

  const move = (thing: Row | undefined, metric: string, next: (from: Value) => Value | undefined): Moved => {
    if (thing === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing' };
    const kind = kindOf(metric);
    if (kind === undefined) return { outcome: 'not-applicable', reason: 'no-such-metric' };
    const from = thing.values[metric] ?? unwritten(kind);
    const to = next(from);
    if (to === undefined) return { outcome: 'failed', reason: 'wrong-type', from };
    if (kind === 'budget' && (to as number) < 0) return { outcome: 'failed', reason: 'empty-budget', from };
    thing.values[metric] = to;
    return { outcome: 'applied', reason: 'written', from, to };
  };

  return {
    add: (thing, metric, by) => move(thing, metric, (from) => (typeof from === 'number' && typeof by === 'number' && Number.isFinite(by) ? from + by : undefined)),
    set: (thing, metric, value) => move(thing, metric, (from) => (typeof value === typeof from && (typeof value === 'boolean' || Number.isFinite(value)) ? (value as Value) : undefined)),
  };
}
