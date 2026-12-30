import type { Words } from '..';
import type { Warning } from '../../wire/messages/card';
import { warned } from '../reply/card';

/** Entering would raise something about this traveler at once, and they have not said `confirm`. */
const refused: Words<{ to: string; warnings: Warning[] }> = ({ to, warnings }) => [`${warnings.map(warned).join(' · ')} · enter ${to} confirm goes in all the same`];

export default refused;
