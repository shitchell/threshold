import type { Words } from '..';

/** What a Game said, as it said it. */
const say: Words<{ outcome: string; text?: string }> = ({ outcome, text }) => {
  if (outcome === 'applied') return [text ?? ''];
  return outcome === 'failed' ? ['The Game said something that is no text.'] : [];
};

export default say;
