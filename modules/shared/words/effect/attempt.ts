import type { Words } from '..';

/** `attempt` holds a group and is told through the effects of that group: it has no line of its own. */
const attempt: Words<unknown> = () => [];

export default attempt;
