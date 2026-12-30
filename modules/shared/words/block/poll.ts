import type { Words } from '..';

type Poll = { question?: string; cards: { id: string; name: string }[]; of?: string; picked: string[] };

/** A poll: its question, its lettered cards with their material, and what the viewer picked. */
const poll: Words<Poll> = ({ question, cards, of, picked }) => [
  ...(question === undefined ? [] : [`  ${question}`]),
  `  ${cards.map(({ id, name }) => `${id} ${name}`).join(' · ')}${of === undefined ? '' : `   (${of})`}`,
  ...(picked.length === 0 ? [] : [`  you picked ${picked.join(', ')}`]),
];

export default poll;
