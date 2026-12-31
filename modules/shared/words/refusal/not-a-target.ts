import type { Words } from '..';

/** An action or a use aimed at what is none of its targets, where the Game has no words of its own for it: the stock `notATarget`. What was sent is printed as it is typed. */
const notATarget: Words<{ command: string; target?: string }> = ({ command, target }) => [target === undefined ? `${command} needs a target.` : `${target} is no target for ${command}.`];

export default notATarget;
