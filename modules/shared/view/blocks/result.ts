import { z } from 'zod';

const ids = z.array(z.string());

/** How a Room ended, as data: a rule gives each traveler by the id of their thing, and a Room keeps and shows each by their name. `because` is printed with the result. */
export const outcome = z.object({
  winner: z.string().optional(),
  winners: z.union([z.enum(['everyone', 'nobody']), ids]).optional(),
  ranks: z.array(z.union([z.string(), ids])).optional(),
  because: z.string().optional(),
  at: ids.optional(),
});

export type Outcome = z.infer<typeof outcome>;

/** The result of a Room that has resolved. */
export default z.looseObject({ kind: z.literal('result'), outcome });
