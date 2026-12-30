import type { Words } from '..';

type Ask = { question?: string; answered: number; of: number; yours?: string };

/** An ask: its question, the viewer's own answer once it is in, and how many have answered. */
const ask: Words<Ask> = ({ question, answered, of, yours }) => [
  ...(question === undefined ? [] : [`  ${question}`]),
  ...(yours === undefined ? [] : [`  your answer: ${yours}`]),
  `  ${answered} of ${of} answered`,
];

export default ask;
