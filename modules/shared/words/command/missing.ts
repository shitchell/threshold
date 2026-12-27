import { usage, type Refusal } from '../../commands';
import type { Words } from '..';

const missing: Words<Extract<Refusal, { kind: 'missing' }>> = ({ command, slot }) => [`${command.label} needs ${slot === 'item' ? 'an' : 'a'} ${slot}: ${usage(command)}`];

export default missing;
