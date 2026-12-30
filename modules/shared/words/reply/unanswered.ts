import { format } from '../../units';
import type { Words } from '..';

/** A call that gave up: no answer of the server came, and how long each was waited for. */
const unanswered: Words<{ seconds: number }> = ({ seconds }, viewer) => [`No answer from the server within ${format({ dimension: 'time', value: seconds }, viewer.units)}.`];

export default unanswered;
