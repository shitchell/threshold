import { z } from 'zod';
import { count } from '../fields';

/** Enters a Room, to play or to watch. */
export const enter = z.looseObject({
  type: z.literal('enter'),
  seq: count,
  /** A Game, a Room or a join code. */
  to: z.string(),
  as: z.enum(['play', 'watch']),
  /** Yes to the warnings of the door card. */
  confirm: z.boolean().optional(),
});

export type Enter = z.infer<typeof enter>;
