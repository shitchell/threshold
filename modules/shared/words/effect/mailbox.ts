import type { Words } from '..';
import { several } from '../carried';

/** What waits for the traveler, as they asked for it. */
const mailbox: Words<{ items: { id: string; name: string }[] }> = ({ items }) => [`mailbox: ${several(items)}`];

export default mailbox;
