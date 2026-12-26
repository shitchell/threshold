import { z } from 'zod';
import { count } from '../fields';

/** The request with this `seq` has run to completion, follow-ons included. */
export const done = z.looseObject({
  type: z.literal('done'),
  re: count,
  accepted: z.boolean(),
  /** Why it was refused: the kind of refusal, and any wording the Game supplied. */
  reason: z.looseObject({ kind: z.string(), words: z.string().optional() }).optional(),
});

export type Done = z.infer<typeof done>;
