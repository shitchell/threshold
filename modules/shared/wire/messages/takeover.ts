import { z } from 'zod';
import { count } from '../fields';

/** A companion takes its session's primary role. */
export const takeover = z.looseObject({
  type: z.literal('takeover'),
  seq: count,
});

export type Takeover = z.infer<typeof takeover>;
