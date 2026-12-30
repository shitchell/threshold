import type { EffectType } from '../../../dispatch/apply';
import type { Flow } from '../flow';

/**
 * `beat`: a reveal that paces itself shows its next answer, and holds one beat more. The beat's clock is data, as a
 * step's is: the Room starts it once this unit is kept.
 * - applied: always (`shown`).
 */
const beat: EffectType = ({ lasts, time }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const clocks = flow.clocks + 1;
  on.held.flow.rounds = { ...flow, shown: flow.shown + 1, clocks, clock: { n: clocks, ms: Number(lasts), late: 0, at: Number(time) } } satisfies Flow;
  return { outcome: 'applied', reason: 'shown', data: { shown: flow.shown + 1 } };
};

export default beat;
