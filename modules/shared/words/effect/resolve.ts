import type { Words } from '..';

/** A Room that ended shows its result as a block of the view, so the effect has no line. One that could not end says why. */
const resolve: Words<{ outcome: string }> = ({ outcome }) => (outcome === 'failed' ? ['The Game ended the Room with what is no outcome.'] : []);

export default resolve;
