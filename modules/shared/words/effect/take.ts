import type { Words } from '..';

type Told = { outcome: string; reason: string; who: string; item?: string; name?: string; cap?: number };

/** A thing picked up: told to the taker as theirs, and to anybody else by the taker's name. One that was not: why. */
const take: Words<Told> = ({ outcome, reason, who, item, name, cap }, viewer) => {
  const thing = name === undefined ? (item ?? 'that') : `${name} (${item})`;
  if (outcome === 'applied') return [`${who === viewer.name ? 'You take' : `${who} takes`} ${thing}.`];
  if (outcome !== 'failed') return [];
  if (reason === 'does-not-fit') return [`No room for ${thing}.`];
  if (reason === 'mint-cap') return [`${thing} stays: one traveler takes ${cap} a day from this Game.`];
  if (reason === 'not-a-traveler') return [`${who} is no traveler, and takes nothing.`];
  return [reason === 'acquire-na' ? 'Nothing is picked up here.' : `${thing} is not lying here.`];
};

export default take;
