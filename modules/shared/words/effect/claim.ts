import type { Words } from '..';

/** An item taken out of the mailbox; and why one is not. */
const claim: Words<{ outcome: string; reason: string; item: string; name?: string }> = ({ outcome, reason, item, name }) => {
  const thing = name === undefined ? item : `${name} (${item})`;
  if (outcome === 'applied') return [`You claim ${thing}.`];
  if (outcome !== 'failed') return [];
  return [reason === 'not-in-mailbox' ? `${thing} is not in your mailbox.` : `No room for ${thing}: it waits in your mailbox.`];
};

export default claim;
