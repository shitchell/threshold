import type { Dimension } from '../../shared/units';

/** What a thing holds for one metric. */
export type Value = number | boolean;

/** The options a declaration writes, as the loader read them. */
export interface Opts {
  start?: unknown;
  range?: readonly [number, number] | undefined;
  scope?: 'room' | 'game' | 'realm' | 'shared' | undefined;
  renew?: 'round' | undefined;
  visible?: 'everyone' | 'owner' | undefined;
}

/** What an operation is given beside the value: the Game's own scale of a bounded metric, the range a declaration clamps to, and whether a count takes an amount that is not whole. */
export interface At {
  readonly ceiling?: number | undefined;
  readonly range?: readonly [number, number] | undefined;
  readonly fraction?: boolean | undefined;
  /** The decimals a number read from the metric is brought to; with none, it is read as the arithmetic left it. */
  readonly decimals?: number | undefined;
}

/** Why an operation wrote nothing. */
export interface Refused {
  readonly failed: string;
}

/** A metric's text form, as data: its value in the Game's units, what that is out of, and what it measures. `shared/words` makes the line of it, for a viewer. */
export interface Shown {
  value: Value;
  of?: number;
  unit?: Dimension;
}

/**
 * One kind of metric, the default export of `kinds/<name>.ts`: its checks, its operations, its translation and its
 * text form. A value is stored in one form, and an amount a rule writes is in the Game's units. An operation the kind
 * does not have is one it does not support.
 */
export interface Kind {
  /** What it holds, as stored, where a declaration writes no start. */
  readonly start: Value;
  /** Why a declaration with these options is none of this kind; nothing where it is one. */
  check(opts: Opts): string | undefined;
  /** The stored value moved by an amount. */
  add?(stored: number, by: number, at: At): number | Refused;
  /** A value a rule wrote, as it is stored. */
  set(value: unknown, at: At): Value | Refused;
  /** The stored value in the Game's units. */
  read(stored: Value, at: At): Value;
  shown(stored: Value, at: At): Shown;
}

/** A number as it is read from a metric: at the nearest multiple of 10 to the minus `decimals`, which takes float noise off it and moves no amount a Game writes; with no decimals given, as it is. */
export function exact(value: number, decimals: number | undefined): number {
  return decimals === undefined ? value : Number(value.toFixed(decimals));
}

export const refused = (ended: Value | Refused): ended is Refused => typeof ended === 'object';

/** A number held inside the range a declaration gives; one with no range is as it is. */
export function clamped(value: number, range: At['range']): number {
  return range === undefined ? value : Math.min(Math.max(value, range[0]), range[1]);
}

/** Why a range is none: it is two numbers, the lower first. */
export function rangeFault(range: Opts['range']): string | undefined {
  if (range === undefined) return undefined;
  const [min, max] = range;
  return typeof min === 'number' && typeof max === 'number' && min <= max ? undefined : `its range is ${JSON.stringify(range)}, and a range is two numbers, the lower first`;
}
