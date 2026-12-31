import type { Words } from '..';

/** An item use that nothing here gives a meaning to, where neither the Game nor the item has words of its own for it: the stock `cantUse`. */
const cantUse: Words<{ verb: string; item?: string }> = ({ verb, item }) => [`You cannot ${verb} ${item ?? 'that'} here.`];

export default cantUse;
