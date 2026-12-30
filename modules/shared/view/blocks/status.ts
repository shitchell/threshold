import { z } from 'zod';

/** One HUD module: its name, its value in the Game's units, what that is out of, what it measures, and the module's options. */
export const line = z.looseObject({
  name: z.string(),
  value: z.union([z.number(), z.boolean()]),
  of: z.number().optional(),
  unit: z.enum(['time', 'mass', 'volume', 'length']).optional(),
  /** The decimals a display keeps of a value translated to the Game's own scale. */
  decimals: z.number().optional(),
  /** Shown in that many equal steps; `lost` names a lost step. */
  steps: z.number().optional(),
  lost: z.string().optional(),
  style: z.string().optional(),
});

export type Line = z.infer<typeof line>;

/** A traveler's own values in a Room: one line per HUD module. */
export default z.looseObject({ kind: z.literal('status'), lines: z.array(line) });
