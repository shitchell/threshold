import { z } from 'zod';

/** The reveal's table: the right card where there is one, and for each traveler the cards they picked, whether they were right, and what the round brought them; then the round's answers as far as the reveal has shown them, each with its author, who picked it and what those picks weigh together. */
export default z.looseObject({
  kind: z.literal('reveal'),
  right: z.object({ id: z.string(), name: z.string() }).optional(),
  rows: z.array(z.object({ who: z.string(), cards: z.array(z.string()), right: z.boolean().optional(), gained: z.number() })),
  answers: z.array(z.object({ who: z.string(), text: z.string(), card: z.string().optional(), picks: z.array(z.string()), weight: z.number().optional() })).optional(),
});
