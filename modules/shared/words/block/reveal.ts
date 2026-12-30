import type { Words } from '..';

type Reveal = { right?: { id: string; name: string }; rows: { who: string; cards: string[]; right?: boolean; gained: number }[]; answers?: { who: string; text: string; card?: string; picks: string[]; weight?: number }[] };

/** The reveal in one line: the right card, then each traveler with what they picked, whether it was right, and what it brought. Then a line for each answer shown: its text and its author, and where a card showed it, the card, who picked it, and what the picks weigh together where that is not their count. */
const reveal: Words<Reveal> = ({ right, rows, answers = [] }) => {
  const each = rows.map(({ who, cards, right: was, gained }) => `${who} ${cards.length === 0 ? '—' : cards.join(',')}${was === true ? ' right' : ''}${gained > 0 ? ` +${gained}` : ''}`);
  const votes = (picks: string[], weight: number | undefined) => `picked by ${picks.length === 0 ? 'nobody' : picks.join(', ')}${weight === undefined || weight === picks.length ? '' : ` · ${weight} votes`}`;
  const shown = answers.map(({ who, text, card, picks, weight }) => `  ${card === undefined ? `${text} — ${who}` : `${card} ${text} — ${who} · ${votes(picks, weight)}`}`);
  return [`REVEAL  ${[...(right === undefined ? [] : [`${right.id} ${right.name}`]), ...each].join(' · ')}`, ...shown];
};

export default reveal;
