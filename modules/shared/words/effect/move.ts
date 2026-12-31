import type { Words } from '..';

/** An item moved from one holder to another; and why one is not. */
const move: Words<{ outcome: string; reason: string; item: string; name?: string }> = ({ outcome, reason, item, name }) => {
  const thing = name === undefined ? item : `${name} (${item})`;
  if (outcome === 'applied') return [`${thing} is moved.`];
  if (outcome !== 'failed') return [];
  if (reason === 'not-held') return [`${thing} is not held there.`];
  return [reason === 'does-not-fit' ? `No room for ${thing}.` : `${thing} cannot go there.`];
};

export default move;
