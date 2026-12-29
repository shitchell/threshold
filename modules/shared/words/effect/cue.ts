import type { Words } from '..';

/** A cue in text: its line, with the names filled in, and silence where it has none. */
const cue: Words<{ outcome: string; text?: string }> = ({ outcome, text }) => {
  if (outcome === 'applied') return text === undefined ? [] : [text];
  return outcome === 'failed' ? ['The Game cued what has no name.'] : [];
};

export default cue;
