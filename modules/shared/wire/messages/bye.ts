import { z } from 'zod';

/** The server ends the connection and says why, in plain words. */
export const bye = z.looseObject({
  type: z.literal('bye'),
  reason: z.string(),
});

export type Bye = z.infer<typeof bye>;
