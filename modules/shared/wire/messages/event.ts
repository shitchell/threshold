import { z } from 'zod';
import { count } from '../fields';

/** One applied effect this surface may see. */
export const event = z.looseObject({
  type: z.literal('event'),
  rev: count,
  /** The Room's time, in a real-time world. */
  time: z.number().optional(),
  kind: z.string(),
  data: z.record(z.string(), z.unknown()),
  /** Any wording the Game supplied. */
  words: z.string().optional(),
  audience: z.enum(['you', 'room']),
});

export type Event = z.infer<typeof event>;
