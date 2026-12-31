import type { Verb } from '../verb';

/** `consume`: the instance is used up. */
const consume: Verb = () => ({ usedUp: true });

export default consume;
