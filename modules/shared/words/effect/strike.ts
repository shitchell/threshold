import type { Words } from '..';

/** A blow: the line of the material the thing is of. */
const strike: Words<{ outcome: string; line?: string }> = ({ outcome, line }) => (outcome === 'applied' && line !== undefined ? [line] : []);

export default strike;
