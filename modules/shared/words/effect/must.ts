import type { Words } from '..';

/** `must` holds a group and is told through the effects of that group: it has no line of its own. */
const must: Words<unknown> = () => [];

export default must;
