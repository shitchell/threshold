import type { Words } from '..';
import { several } from '../carried';

/** What the traveler carries, as they asked for it. */
const inventory: Words<{ items: { id: string; name: string }[] }> = ({ items }) => [`inventory: ${several(items)}`];

export default inventory;
