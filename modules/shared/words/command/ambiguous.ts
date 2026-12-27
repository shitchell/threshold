import { handles, type Refusal } from '../../commands';
import type { Words } from '..';

const ambiguous: Words<Extract<Refusal, { kind: 'ambiguous' }>> = ({ word, candidates }) => {
  const names = handles(candidates);
  return [`"${word}" could be ${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}.`];
};

export default ambiguous;
