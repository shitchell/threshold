import { z } from 'zod';
import { count } from '../fields';

/** Asks for the door card this traveler would be shown. */
export const door = z.looseObject({
  type: z.literal('door'),
  seq: count,
  /** A Game, a Room or a join code. */
  to: z.string(),
});

export type Door = z.infer<typeof door>;
