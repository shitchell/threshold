import type { Words } from '..';

/** A use whose meaning holds once and is spent, where the Game has no words of its own for it: the stock `alreadyUsed`. */
const alreadyUsed: Words<{ verb: string; item: string }> = ({ verb, item }) => [`You cannot ${verb} ${item} again yet: you have already used one for what it does here.`];

export default alreadyUsed;
