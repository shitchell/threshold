import type { Refusal } from '../../commands';
import type { Words } from '..';

/** A word that names the sender's own among what a slot knows: said as the server says a pick of one's own answer. */
const own: Words<Extract<Refusal, { kind: 'own' }>> = ({ option }) => [`${option.id} is your own answer.`];

export default own;
