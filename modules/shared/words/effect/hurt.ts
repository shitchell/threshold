import type { Words } from '..';
import add from './add';

/** Health that went down: told as any number that moved is. */
const hurt: Words<Parameters<typeof add>[0]> = (told, viewer) => add(told, viewer);

export default hurt;
