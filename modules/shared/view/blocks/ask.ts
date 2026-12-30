import { z } from 'zod';

/** An ask that runs: its question, how many of those who play the round have answered, and the viewer's own answer once it is in. */
export default z.looseObject({
  kind: z.literal('ask'),
  question: z.string().optional(),
  answered: z.number(),
  of: z.number(),
  yours: z.string().optional(),
});
