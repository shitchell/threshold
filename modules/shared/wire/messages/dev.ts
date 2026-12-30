import { z } from 'zod';
import { count } from '../fields';

/**
 * One question to the dev channel: a server answers it only when it was started for development. It needs no session,
 * so asking makes no traveler, and it changes nothing but a manual clock.
 */
export const dev = z.looseObject({
  type: z.literal('dev'),
  seq: count,
  /** What is asked: `rooms`, `room`, `log`, `traveler`, `diagnostics` or `advance`. */
  ask: z.string(),
  /** The join code of the Room asked about. */
  code: z.string().optional(),
  /** The name of the traveler asked about. */
  name: z.string().optional(),
  /** Of a log, only its last units, and of the diagnostics only the last: this many. */
  last: count.optional(),
  /** Of a log, only what was refused, failed or was not applicable. */
  failed: z.boolean().optional(),
  /** How far the clock is to move, in milliseconds. */
  ms: count.optional(),
});

export type Dev = z.infer<typeof dev>;
