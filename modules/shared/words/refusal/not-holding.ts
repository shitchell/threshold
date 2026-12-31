import type { Words } from '..';

/** A use of an item its sender does not carry, where the Game has no words of its own for it: the stock `notHolding`. What was sent is printed as it is typed. */
const notHolding: Words<{ item: string }> = ({ item }) => [`You do not carry ${item}.`];

export default notHolding;
