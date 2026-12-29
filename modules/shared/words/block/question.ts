import type { Words } from '..';

/** The open question, as the Game wrote it, line by line. */
const question: Words<{ say: string[] }> = ({ say }) => say;

export default question;
