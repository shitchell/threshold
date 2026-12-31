import { exact, type At, type Kind, type Refused } from '../kind';

/** The one range every bounded value is stored on, whatever scale a Game reads it in (`v0:D37`). */
const [EMPTY, FULL] = [0, 100] as const;

/** How near a bound a written value is set to that bound: one part in 10⁹ of the range. It removes float error and nothing else. */
const SNAP = (FULL - EMPTY) * 1e-9;

/** How much of the stored range one unit of the Game's own scale is. */
const unit = ({ ceiling = FULL }: At) => (FULL - EMPTY) / ceiling;

/** A written value: never past a bound, and at the bound where it is within the snap of it. Nothing else is rounded. */
function settled(value: number): number {
  if (value - EMPTY <= SNAP) return EMPTY;
  if (FULL - value <= SNAP) return FULL;
  return value;
}

/**
 * The stored value on the Game's own scale: full is its ceiling. It is read with no float noise, and never as a bound
 * it has not reached: a value above empty that would read as none, or below full that would read as full, is read as
 * the arithmetic left it.
 */
const read = (stored: number, { ceiling = FULL, decimals }: At): number => {
  const raw = (stored * ceiling) / (FULL - EMPTY);
  const clean = exact(raw, decimals);
  return (stored > EMPTY && clean <= 0) || (stored < FULL && clean >= ceiling) ? raw : clean;
};

/**
 * `bounded`: a value between empty and full, stored on 0–100 at full precision; the built-in `health` is the one there
 * is. A Game with a `ceiling` reads and writes it on its own scale — with a ceiling of 3, one is a heart.
 */
const bounded = {
  start: FULL,
  check: () => 'a bounded metric is built in, and a Game declares none',
  add: (stored: number, by: number, at: At): number => settled(stored + by * unit(at)),
  set: (value: unknown, at: At): number | Refused => (typeof value === 'number' && Number.isFinite(value) ? settled(value * unit(at)) : { failed: 'wrong-type' }),
  read,
  shown: (stored: number, at: At) => ({ value: read(stored, at), of: at.ceiling ?? FULL }),
} satisfies Kind;

export default bounded;
