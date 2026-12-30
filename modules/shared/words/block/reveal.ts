import type { Words } from '..';

type Reveal = { right?: { id: string; name: string }; rows: { who: string; cards: string[]; right?: boolean; gained: number }[] };

/** The reveal in one line: the right card, then each traveler with what they picked, whether it was right, and what it brought. */
const reveal: Words<Reveal> = ({ right, rows }) => {
  const each = rows.map(({ who, cards, right: was, gained }) => `${who} ${cards.length === 0 ? '—' : cards.join(',')}${was === true ? ' right' : ''}${gained > 0 ? ` +${gained}` : ''}`);
  return [`REVEAL  ${[...(right === undefined ? [] : [`${right.id} ${right.name}`]), ...each].join(' · ')}`];
};

export default reveal;
