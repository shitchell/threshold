import type { Words } from '..';

/** How many have answered, of how many who play the round. */
const answered: Words<{ outcome: string; answered: number; of: number }> = ({ outcome, answered: count, of }) => (outcome === 'applied' ? [`${count} of ${of} answered`] : []);

export default answered;
