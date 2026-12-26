import { z } from 'zod';
import { count } from '../fields';

/** Changes one setting of the sender. */
export const setting = z.looseObject({
  type: z.literal('setting'),
  seq: count,
  key: z.string(),
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export type Setting = z.infer<typeof setting>;
