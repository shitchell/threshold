import type { Words } from '..';
import type { Line } from '../../view/blocks/status';
import { amount } from '../amount';

/** How many of `steps` equal steps a value out of `of` fills: a step that holds anything is filled, so a value above zero never shows as none. */
const filled = (value: number, of: number, steps: number) => Math.min(steps, Math.ceil(Number(((value * steps) / of).toFixed(9))));

/**
 * One HUD module as one line: its name and its value in the viewer's units — `guesses 1`, `height 1.8 m`; out of what
 * it is out of — `health 80/100`; in steps where the module's options ask for them — `health 3 of 5`, or by the name
 * of a lost step, `wounds 2 of 5`.
 */
function module({ name, value, of, steps, lost, unit, decimals }: Line, viewer: Parameters<Words<unknown>>[1]): string {
  if (typeof value === 'number' && of !== undefined && steps !== undefined && steps > 0) {
    const whole = filled(value, of, steps);
    return lost === undefined ? `${name} ${whole} of ${steps}` : `${lost}s ${steps - whole} of ${steps}`;
  }
  const shown = amount(value, { unit, decimals }, viewer);
  return of === undefined ? `${name} ${shown}` : `${name} ${shown}/${of}`;
}

/** The status block: a traveler's own values, one line per HUD module. */
const status: Words<{ lines: Line[] }> = ({ lines }, viewer) => lines.map((line) => module(line, viewer));

export default status;
