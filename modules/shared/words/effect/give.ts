import type { Words } from '..';

type Told = { outcome: string; reason: string; to: string; item: string; name?: string };

/** An item given: into the inventory, or into the mailbox where it does not fit. One that was not: why. */
const give: Words<Told> = ({ outcome, reason, to, item, name }, viewer) => {
  const thing = name === undefined ? item : `${name} (${item})`;
  const mine = to === viewer.name;
  if (outcome === 'applied' && reason === 'mailed') return [`${thing} does not fit: it waits in ${mine ? 'your' : `${to}'s`} mailbox.`];
  if (outcome === 'applied') return [`${mine ? 'You are' : `${to} is`} given ${thing}.`];
  return outcome === 'failed' ? [`${thing} is held by another traveler.`] : [];
};

export default give;
