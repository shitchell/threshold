import { clamped, refused, type At, type Kind, type Opts, type Refused } from '../kind';
import count from './count';

/** `budget`: a count that cannot go below zero. A spend it does not hold fails; a range never turns such a spend into zero. */
const budget = {
  start: 0,
  check(opts: Opts): string | undefined {
    const fault = count.check(opts);
    if (fault !== undefined) return fault;
    return typeof opts.start === 'number' && opts.start < 0 ? `its start is ${opts.start}, below zero, where a budget never is` : undefined;
  },
  add(stored: number, by: number, at: At): number | Refused {
    const next = count.add(stored, by, {});
    if (refused(next)) return next;
    return next < 0 ? { failed: 'empty-budget' } : clamped(next, at.range);
  },
  set(value: unknown, at: At): number | Refused {
    const next = count.set(value, {});
    if (refused(next)) return next;
    return next < 0 ? { failed: 'empty-budget' } : clamped(next, at.range);
  },
  read: count.read,
  shown: count.shown,
} satisfies Kind;

export default budget;
