import type { EffectType } from '../apply';

/**
 * `add`: a thing's number moves by an amount; a negative amount spends.
 * - not applicable: the thing is not in this Room (`no-such-thing`), or has no such metric (`no-such-metric`).
 * - failed: the metric or the amount is no number (`wrong-type`); a budget does not hold what is spent (`empty-budget`).
 * - applied: otherwise (`written`).
 */
const add: EffectType = ({ to, metric, by }, on) => {
  const thing = on.thing(to);
  const { outcome, reason, ...moved } = on.metrics.add(thing, String(metric), by);
  return { outcome, reason, data: { who: thing?.name ?? String(to), metric: String(metric), ...(typeof by === 'number' ? { by } : {}), ...moved } };
};

export default add;
