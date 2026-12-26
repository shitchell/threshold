import { z } from 'zod';
import { count } from '../fields';

/** Yes or no to the question an `ask` put. */
export const answer = z.looseObject({
  type: z.literal('answer'),
  seq: count,
  yes: z.boolean(),
});

export type Answer = z.infer<typeof answer>;
