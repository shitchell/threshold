import { z } from 'zod';
import { bothAs } from '../../commands/settings';
import { count } from '../fields';

const command = {
  name: z.string(),
  label: z.string(),
  slots: z.array(
    z.looseObject({
      slot: z.enum(['item', 'target', 'choice', 'text']),
      options: z.array(z.looseObject({ id: z.string() })).optional(),
      count: count.optional(),
    }),
  ),
};

/**
 * The commands possible now. A slot lists its options, or says how many there are. `hidden` holds the commands that
 * are not listed because they would be refused now, each with why: the kind of refusal, and any wording the Game
 * supplied. `wordNamingBoth` is the setting of that name as it is where the list was made: how the matcher takes a
 * word that names both a traveler and another thing.
 */
export const commands = z.looseObject({
  type: z.literal('commands'),
  rev: count,
  wordNamingBoth: z.enum(bothAs),
  commands: z.array(z.looseObject(command)),
  hidden: z.array(z.looseObject({ ...command, reason: z.looseObject({ kind: z.string(), words: z.string().optional() }) })).optional(),
});

export type Commands = z.infer<typeof commands>;
