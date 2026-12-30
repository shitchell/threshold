import { z } from 'zod';

/** A Room that waits for its players: its Game, its join code, how many are in, and how many it takes. */
export default z.looseObject({ kind: z.literal('lobby'), game: z.string(), code: z.string(), playing: z.number(), min: z.number(), max: z.number().optional() });
