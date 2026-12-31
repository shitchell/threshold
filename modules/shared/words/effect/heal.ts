import type { Words } from '..';
import add from './add';

/** Health that went up: told as any number that moved is. */
const heal: Words<Parameters<typeof add>[0]> = (told, viewer) => add(told, viewer);

export default heal;
