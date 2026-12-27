import type { Refusal } from '../../commands';
import type { Words } from '..';

const unknown: Words<Extract<Refusal, { kind: 'unknown' }>> = ({ word, expected, nearest }) => {
  const what = word === '' ? `No ${expected} was typed` : `No ${expected} "${word}" here`;
  return [nearest === undefined ? `${what}.` : `${what} — did you mean ${nearest}?`];
};

export default unknown;
