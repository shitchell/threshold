import { clamped, exact, rangeFault, type At, type Kind, type Opts, type Refused } from '../kind';

/** `length`: a length, stored in metres and shown to each viewer through the units layer; the built-in `height` is the one there is. */
const length = {
  start: 0,
  check({ start, range }: Opts): string | undefined {
    if (start !== undefined && (typeof start !== 'number' || !Number.isFinite(start))) return `its start is ${JSON.stringify(start)}, and a length starts at a number of metres`;
    return rangeFault(range);
  },
  add: (stored: number, by: number, at: At): number => clamped(stored + by, at.range),
  set: (value: unknown, at: At): number | Refused => (typeof value === 'number' && Number.isFinite(value) ? clamped(value, at.range) : { failed: 'wrong-type' }),
  read: (stored: number, at: At): number => exact(stored, at.decimals),
  shown: (stored: number, at: At) => ({ value: exact(stored, at.decimals), unit: 'length' as const }),
} satisfies Kind;

export default length;
