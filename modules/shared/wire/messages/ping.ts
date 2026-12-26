import { z } from 'zod';
import { count } from '../fields';

/** Asks only for its `done`. */
export const ping = z.looseObject({
  type: z.literal('ping'),
  seq: count,
});

export type Ping = z.infer<typeof ping>;
