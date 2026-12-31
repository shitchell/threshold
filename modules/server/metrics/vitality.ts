import { called } from '../../shared/ids';
import type { Applying } from '../dispatch/apply';
import type { Recorded } from '../dispatch/records';
import { exact } from './kind';

/**
 * Health moved by a `hurt` or a `heal`, by an amount in the Game's units, or healed to `full`. A traveler's health is
 * the Game's `health` — real or borrowed, as its sheet says — written through its kind. A thing's own health is a
 * value of the Room, in the Game's units: it is hurt down to none and healed by an amount.
 * - not applicable: the thing is not in this Room (`no-such-thing`); it is a traveler where vitality is `na`
 *   (`vitality-na`); it is a thing with no health (`no-health`), or one healed to a full it does not have (`no-full`).
 * - failed: the amount is no number, or is below zero (`wrong-type`).
 * - applied: otherwise (`written`). Its record keeps the id of whose health it is: health at most zero raises `eliminate` about them.
 */
export function vital(on: Applying, target: unknown, by: unknown, heals: boolean): Omit<Recorded, 'effect' | 'rule'> {
  const thing = on.thing(target);
  const who = thing?.name ?? called(target);
  if (thing === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { who, metric: 'health' } };
  const full = heals && by === 'full';
  if (!full && (typeof by !== 'number' || !Number.isFinite(by) || by < 0)) return { outcome: 'failed', reason: 'wrong-type', data: { who, metric: 'health' } };
  const amount = full ? 0 : (by as number);
  const about = { who: thing.id };

  if (thing.kind !== 'traveler') {
    const had = thing.values.health;
    if (typeof had !== 'number' || full) return { outcome: 'not-applicable', reason: typeof had === 'number' ? 'no-full' : 'no-health', data: { who, metric: 'health' } };
    const to = exact(heals ? had + amount : Math.max(0, had - amount), on.sheet.entries.get('health')?.at.decimals);
    thing.values.health = to;
    return { outcome: 'applied', reason: 'written', data: { who, metric: 'health', by: amount, from: had, to }, about };
  }

  if (!on.sheet.vital) return { outcome: 'not-applicable', reason: 'vitality-na', data: { who, metric: 'health' } };
  const { outcome, reason, ...moved } = full ? on.metrics.set(on.held, thing, 'health', on.sheet.ceiling) : on.metrics.add(on.held, thing, 'health', heals ? amount : -amount);
  return { outcome, reason, data: { who, metric: 'health', ...(full ? {} : { by: amount }), ...moved }, about };
}
