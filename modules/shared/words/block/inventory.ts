import type { Words } from '..';
import type { Item } from '../../view/blocks/inventory';
import { several } from '../carried';

/** What the traveler carries, in one line. */
const inventory: Words<{ items: Item[] }> = ({ items }) => [`inventory: ${several(items)}`];

export default inventory;
