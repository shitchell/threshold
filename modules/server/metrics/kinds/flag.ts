import type { Kind, Opts, Refused } from '../kind';

/** `flag`: yes or no. A rule sets it and asks whether it `is`; there is nothing to add to. */
const flag = {
  start: false,
  check({ start, range }: Opts): string | undefined {
    if (start !== undefined && typeof start !== 'boolean') return `its start is ${JSON.stringify(start)}, and a flag starts at yes or no: true or false`;
    return range === undefined ? undefined : 'it has a range, and a flag has none';
  },
  set: (value: unknown): boolean | Refused => (typeof value === 'boolean' ? value : { failed: 'wrong-type' }),
  read: (stored: boolean): boolean => stored,
  shown: (stored: boolean) => ({ value: stored }),
} satisfies Kind;

export default flag;
