import type { Refusal } from '../../commands';
import type { Words } from '..';

const extra: Words<Extract<Refusal, { kind: 'extra' }>> = ({ command, words }) => [`${command.label} takes nothing more: "${words}" is too much.`];

export default extra;
