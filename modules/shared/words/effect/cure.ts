import type { Words } from '..';
import tick from './tick';

/** A condition that an action ended: told as one whose clock ran out is. */
const cure: Words<Parameters<typeof tick>[0]> = (told, viewer) => tick(told, viewer);

export default cure;
