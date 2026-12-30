import type { Words } from '..';
import type { Row } from '../../view/blocks/scores';

/** The results in one line: each traveler with their rank and their score; two with one score share a rank. */
const results: Words<{ rows: Row[] }> = ({ rows }) => [
  `RESULTS  ${rows.map(({ name, score }) => `${1 + rows.filter((other) => other.score > score).length} ${name} ${score}`).join(' · ')}`,
];

export default results;
