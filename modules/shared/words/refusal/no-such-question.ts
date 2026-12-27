import type { Words } from '..';

/** The dev channel was asked what it has no answer for. */
const noSuchQuestion: Words<{ word: string; known: string[] }> = ({ word, known }) => [`The dev channel of this server has no question "${word}" · it answers: ${known.join(' · ')}`];

export default noSuchQuestion;
