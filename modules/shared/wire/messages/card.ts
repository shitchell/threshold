import { z } from 'zod';

/** A door card: what entering would mean for this traveler. */
export const card = z.looseObject({
  type: z.literal('card'),
  card: z.looseObject({ name: z.string() }),
});

export type Card = z.infer<typeof card>;
