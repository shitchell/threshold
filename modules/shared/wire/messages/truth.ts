import { z } from 'zod';
import { count } from '../fields';

/** What the dev channel answers: what the server holds, with no visibility rule applied. */
export const truth = z.looseObject({
  type: z.literal('truth'),
  re: count,
  /** The question it answers. Its lines are the words of `truth/<about>`. */
  about: z.string(),
  data: z.record(z.string(), z.unknown()),
});

export type Truth = z.infer<typeof truth>;
