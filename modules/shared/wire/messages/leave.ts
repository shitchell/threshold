import { z } from 'zod';
import { count } from '../fields';

/** Leaves the Room the traveler is in. */
export const leave = z.looseObject({
  type: z.literal('leave'),
  seq: count,
});

export type Leave = z.infer<typeof leave>;
