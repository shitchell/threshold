import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `add`: a thing's number moves by an amount; a negative amount spends.
 * - not applicable: the thing is not in this Room (`no-such-thing`), or it is no traveler and holds no such value (`no-such-metric`).
 * - failed: the Game neither owns the metric nor shares it (`not-yours`); the metric or the amount is no number
 *   (`wrong-type`); a whole number is given a fraction (`not-whole`); a budget does not hold what is spent (`empty-budget`).
 * - applied: otherwise (`written`).
 */
const add: EffectType = ({ to, metric, by }, on) => {
  const thing = on.thing(to);
  const { outcome, reason, ...moved } = on.metrics.add(on.held, thing, String(metric), by);
  return { outcome, reason, data: { who: thing?.name ?? called(to), metric: String(metric), ...(typeof by === 'number' ? { by } : {}), ...moved } };
};

export default add;
