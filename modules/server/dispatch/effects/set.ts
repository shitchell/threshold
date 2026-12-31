import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `set`: a thing's number or flag takes a value.
 * - not applicable: the thing is not in this Room (`no-such-thing`), or it is no traveler and holds no such value (`no-such-metric`).
 * - failed: the Game neither owns the metric nor shares it (`not-yours`); the value is not of the metric's type
 *   (`wrong-type`); a whole number is given a fraction (`not-whole`); a budget would go below zero (`empty-budget`).
 * - applied: otherwise (`written`).
 */
const set: EffectType = ({ to, metric, value }, on) => {
  const thing = on.thing(to);
  const { outcome, reason, ...moved } = on.metrics.set(on.held, thing, String(metric), value);
  return { outcome, reason, data: { who: thing?.name ?? called(to), metric: String(metric), ...moved } };
};

export default set;
