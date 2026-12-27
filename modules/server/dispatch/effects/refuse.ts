import type { EffectType } from '../apply';

/**
 * `refuse`: the whole action is refused, in the Game's message or the stock one.
 * - failed: always (`refused`): nothing of the action applies. Inside an `attempt` it is that group which does not apply.
 */
const refuse: EffectType = ({ message }) => ({ outcome: 'failed', reason: 'refused', data: {}, ...(typeof message === 'string' ? { words: message } : {}) });

export default refuse;
