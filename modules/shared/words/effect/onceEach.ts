import type { Words } from '..';

/** `onceEach` holds a group and is told through the effects of that group: it has no line of its own. */
const onceEach: Words<unknown> = () => [];

export default onceEach;
