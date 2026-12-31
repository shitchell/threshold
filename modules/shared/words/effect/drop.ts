import type { Words } from '..';
import { several } from '../carried';

/** What a traveler left where they stand: told to them as theirs, and to anybody else by their name. */
const drop: Words<{ outcome: string; who: string; items?: { id: string; name: string }[] }> = ({ outcome, who, items }, viewer) =>
  outcome === 'applied' ? [`${who === viewer.name ? 'You drop' : `${who} drops`} ${several(items ?? [])}.`] : [];

export default drop;
