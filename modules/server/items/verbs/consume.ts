import type { Verb } from '../verb';

/** `consume`: the instance is used up. It takes no aim: the use is about its user. */
const consume: Verb = { aimed: false, spend: () => ({ usedUp: true }) };

export default consume;
