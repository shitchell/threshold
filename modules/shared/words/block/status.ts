import type { Words } from '..';
import type { Line } from '../../view/blocks/status';
import { amount } from '../amount';

/** The longest scale that the style `hearts` draws a heart for each unit of. */
const MOST_HEARTS = 20;

/** How many of `steps` equal steps a value out of `of` fills: a step that holds anything is filled, so a value above zero never shows as none. */
const filled = (value: number, of: number, steps: number) => Math.min(steps, Math.ceil(Number(((value * steps) / of).toFixed(9))));

/**
 * One HUD module as one line: its name and its value in the viewer's units — `guesses 1`, `height 1.8 m`; out of what
 * it is out of — `health 80/100`; in steps where the module's options ask for them — `health 3 of 5`, or by the name
 * of a lost step, `wounds 2 of 5`; in the style `hearts`, a heart for each whole unit of a scale of at most twenty,
 * a full one for each that holds anything — `health ♥♥♡ 2/3`.
 */
function module({ name, value, of, steps, lost, unit, decimals, style }: Line, viewer: Parameters<Words<unknown>>[1]): string {
  if (typeof value === 'number' && of !== undefined && steps !== undefined && steps > 0) {
    const whole = filled(value, of, steps);
    return lost === undefined ? `${name} ${whole} of ${steps}` : `${lost}s ${steps - whole} of ${steps}`;
  }
  const shown = amount(value, { unit, decimals }, viewer);
  if (style === 'hearts' && typeof value === 'number' && of !== undefined && Number.isInteger(of) && of > 0 && of <= MOST_HEARTS) {
    const whole = filled(value, of, of);
    return `${name} ${'♥'.repeat(whole)}${'♡'.repeat(of - whole)} ${shown}/${of}`;
  }
  return of === undefined ? `${name} ${shown}` : `${name} ${shown}/${of}`;
}

/** One condition a traveler carries, as one line: its name, and the ticks that remain of it where it acts here and counts any, or that it is dormant here. */
function condition({ name, acts, left }: { name: string; acts: boolean; left?: number }): string {
  if (!acts) return `${name} · dormant here`;
  return left === undefined ? name : `${name} · ${left} ${left === 1 ? 'tick' : 'ticks'} left`;
}

/** The status block: a traveler's own values, one line per HUD module, and one for each condition they carry. */
const status: Words<{ lines: Line[] }> = ({ lines }, viewer) =>
  lines.flatMap((line) => (line.name === 'conditions' && Array.isArray(line.held) ? (line.held as Parameters<typeof condition>[0][]).map(condition) : [module(line, viewer)]));

export default status;
