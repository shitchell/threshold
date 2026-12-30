import { format, type Dimension } from '../units';
import type { Viewer } from '.';

/** How an amount is shown: what it measures, where it is a quantity; the decimals a display keeps, where it was translated to a Game's own scale. */
export interface Show {
  unit?: Dimension | undefined;
  decimals?: number | undefined;
}

/**
 * An amount as one viewer reads it. A quantity is in the viewer's units, through the units layer. A translated amount
 * is rounded for the display only, and one above zero is never shown as zero: it keeps its first digit instead.
 * Anything else is as it is.
 */
export function amount(value: number | boolean | undefined, { unit, decimals }: Show, viewer: Viewer): string {
  if (typeof value !== 'number') return String(value);
  if (unit !== undefined) return format({ dimension: unit, value }, viewer.units);
  if (decimals === undefined) return String(value);
  const rounded = Number(value.toFixed(decimals));
  return rounded === 0 && value > 0 ? value.toPrecision(1) : String(rounded);
}
