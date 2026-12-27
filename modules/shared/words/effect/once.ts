import type { Words } from '..';

/** `once` holds a group and is told through the effects of that group: it has no line of its own. */
const once: Words<unknown> = () => [];

export default once;
