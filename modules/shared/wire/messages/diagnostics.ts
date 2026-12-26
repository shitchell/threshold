import { z } from 'zod';

/** The server's list of load errors and warnings. */
export const diagnostics = z.looseObject({
  type: z.literal('diagnostics'),
  entries: z.array(
    z.looseObject({
      level: z.enum(['error', 'warning']),
      game: z.string().optional(),
      code: z.string(),
      message: z.string(),
      hint: z.string(),
    }),
  ),
});

export type Diagnostics = z.infer<typeof diagnostics>;
