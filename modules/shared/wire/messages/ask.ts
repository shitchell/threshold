import { z } from 'zod';

/** A yes-or-no question put to this traveler, in the Game's lines. */
export const ask = z.looseObject({
  type: z.literal('ask'),
  say: z.array(z.string()),
});

export type Ask = z.infer<typeof ask>;
