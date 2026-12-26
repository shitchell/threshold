import { z } from 'zod';
import { count } from '../fields';

/** The commands possible now. A slot lists its options, or says how many there are. */
export const commands = z.looseObject({
  type: z.literal('commands'),
  rev: count,
  commands: z.array(
    z.looseObject({
      name: z.string(),
      label: z.string(),
      slots: z.array(
        z.looseObject({
          slot: z.enum(['item', 'target', 'choice', 'text']),
          options: z.array(z.looseObject({ id: z.string() })).optional(),
          count: count.optional(),
        }),
      ),
    }),
  ),
});

export type Commands = z.infer<typeof commands>;
