import type { Words } from '..';

type Told = { outcome: string; reason: string; item: string; name?: string; changed?: { key: string; from: number; to: number }[] };

/** What a use did to the item that was used: used up, what of it moved, or that it cost nothing here. One that the verb's mechanics refuse: why. A verb that spends nothing says nothing. */
const spend: Words<Told> = ({ outcome, reason, item, name, changed = [] }) => {
  const thing = name === undefined ? item : `${name} (${item})`;
  if (outcome === 'failed') return [reason === 'no-such-verb' ? `Nothing here knows how to use ${thing} so.` : `${thing} is ${reason}.`];
  if (outcome !== 'applied') return [];
  if (reason === 'used-up') return [`${thing} is used up.`];
  if (reason === 'free') return [`${thing} costs nothing here.`];
  return changed.map(({ key, from, to }) => `${thing}: ${key} ${from} → ${to}`);
};

export default spend;
