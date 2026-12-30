import { z } from 'zod';

/** The reveal's table: the right card where there is one, and for each traveler the cards they picked, whether they were right, and what the round brought them. */
export default z.looseObject({
  kind: z.literal('reveal'),
  right: z.object({ id: z.string(), name: z.string() }).optional(),
  rows: z.array(z.object({ who: z.string(), cards: z.array(z.string()), right: z.boolean().optional(), gained: z.number() })),
});
