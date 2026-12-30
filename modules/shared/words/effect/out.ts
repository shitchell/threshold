import type { Words } from '..';

/** Said to one who came while a round runs. */
const out: Words<{ outcome: string }> = ({ outcome }) => (outcome === 'applied' ? ['A round is running: you watch it, and play from the next round.'] : []);

export default out;
