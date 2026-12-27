import type { EffectType } from '../apply';

/**
 * `set`: a thing's number or flag takes a value.
 * - not applicable: the thing is not in this Room (`no-such-thing`), or has no such metric (`no-such-metric`).
 * - failed: the value is not of the metric's type (`wrong-type`); a budget would go below zero (`empty-budget`).
 * - applied: otherwise (`written`).
 */
const set: EffectType = ({ to, metric, value }, on) => {
  const thing = on.thing(to);
  const { outcome, reason, ...moved } = on.metrics.set(thing, String(metric), value);
  return { outcome, reason, data: { who: thing?.name ?? String(to), metric: String(metric), ...moved } };
};

export default set;
