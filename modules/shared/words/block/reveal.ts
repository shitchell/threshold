import type { Words } from '..';

type Reveal = { right?: { id: string; name: string }; rows: { who: string; cards: string[]; right?: boolean; gained: number }[]; answers?: { who: string; text: string; card?: string; picks: string[] }[] };

/** The reveal in one line: the right card, then each traveler with what they picked, whether it was right, and what it brought. Then a line for each answer shown: its card, its text, its author, and who picked it. */
const reveal: Words<Reveal> = ({ right, rows, answers = [] }) => {
  const each = rows.map(({ who, cards, right: was, gained }) => `${who} ${cards.length === 0 ? '—' : cards.join(',')}${was === true ? ' right' : ''}${gained > 0 ? ` +${gained}` : ''}`);
  const shown = answers.map(({ who, text, card, picks }) => `  ${card === undefined ? '' : `${card} `}${text} — ${who} · picked by ${picks.length === 0 ? 'nobody' : picks.join(', ')}`);
  return [`REVEAL  ${[...(right === undefined ? [] : [`${right.id} ${right.name}`]), ...each].join(' · ')}`, ...shown];
};

export default reveal;
