import { format } from '../../units';
import type { Words } from '..';

/** A wait that ended before what it waited for: what that was, and how long it held. */
const timeout: Words<{ awaited: string; seconds: number }> = ({ awaited, seconds }, viewer) => [`No ${awaited} in ${format({ dimension: 'time', value: seconds }, viewer.units)}.`];

export default timeout;
