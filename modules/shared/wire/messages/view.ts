import { z } from 'zod';
import { count } from '../fields';

/** What this surface is shown, whole: a list of blocks, each of one kind. */
export const view = z.looseObject({
  type: z.literal('view'),
  rev: count,
  blocks: z.array(z.looseObject({ kind: z.string() })),
});

export type View = z.infer<typeof view>;
