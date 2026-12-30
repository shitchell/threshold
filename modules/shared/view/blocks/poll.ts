import { z } from 'zod';

/** A poll that runs: its question, its cards in order with the material they are made of, and what this viewer has picked. */
export default z.looseObject({
  kind: z.literal('poll'),
  question: z.string().optional(),
  cards: z.array(z.object({ id: z.string(), name: z.string() })),
  of: z.string().optional(),
  picked: z.array(z.string()),
});
