import type { Words } from '..';
import type { Row } from '../../view/blocks/scores';

/** The scoreboard in one line. */
const scores: Words<{ rows: Row[] }> = ({ rows }) => [`scores: ${rows.map(({ name, score }) => `${name} ${score}`).join(' · ')}`];

export default scores;
