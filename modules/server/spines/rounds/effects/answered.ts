import type { EffectType } from '../../../dispatch/apply';

/**
 * `answered`: the Room is told how many of those who play the round have answered the running ask. It changes nothing.
 * - applied: always (`counted`).
 */
const answered: EffectType = ({ answered: count, of }) => ({ outcome: 'applied', reason: 'counted', data: { answered: Number(count), of: Number(of) } });

export default answered;
