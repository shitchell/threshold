import { z } from 'zod';
import { count } from '../fields';

/** One command the player chose, as data: a tap and a typed line make the same message. */
export const act = z.looseObject({
  type: z.literal('act'),
  seq: count,
  name: z.string(),
  item: z.string().optional(),
  target: z.string().optional(),
  choice: z.string().optional(),
  text: z.string().optional(),
});

export type Act = z.infer<typeof act>;
