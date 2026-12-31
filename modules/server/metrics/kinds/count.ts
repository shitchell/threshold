import { clamped, exact, rangeFault, type At, type Kind, type Opts, type Refused } from '../kind';

/** `count`: a whole number, which a rule adds to, sets and compares; `score` is one. An amount is never rounded: a fraction is refused, and kept as it is where the write says the count takes one. */
const count = {
  start: 0,
  check({ start, range }: Opts): string | undefined {
    if (start !== undefined && !Number.isInteger(start)) return `its start is ${JSON.stringify(start)}, and it starts at a whole number`;
    return rangeFault(range);
  },
  add: (stored: number, by: number, at: At): number | Refused => (at.fraction === true || Number.isInteger(by) ? clamped(stored + by, at.range) : { failed: 'not-whole' }),
  set(value: unknown, at: At): number | Refused {
    if (typeof value !== 'number' || !Number.isFinite(value)) return { failed: 'wrong-type' };
    return at.fraction === true || Number.isInteger(value) ? clamped(value, at.range) : { failed: 'not-whole' };
  },
  read: (stored: number, at: At): number => exact(stored, at.decimals),
  shown: (stored: number, at: At) => ({ value: exact(stored, at.decimals) }),
} satisfies Kind;

export default count;
