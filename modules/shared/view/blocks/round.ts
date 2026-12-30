import { z } from 'zod';

/** The header of a round: which round of how many, the step that runs, and its clock in seconds — how long it lasts, how much later it starts for this viewer, and what is left for them. */
export default z.looseObject({
  kind: z.literal('round'),
  round: z.number(),
  of: z.number(),
  step: z.string().optional(),
  lasts: z.number().optional(),
  late: z.number().optional(),
  left: z.number().optional(),
});
