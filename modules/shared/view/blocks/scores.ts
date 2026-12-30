import { z } from 'zod';

/** One traveler's score. */
export const row = z.object({ name: z.string(), score: z.number() });

export type Row = z.infer<typeof row>;

/** The scoreboard: everyone who plays, the highest score first. */
export default z.looseObject({ kind: z.literal('scores'), rows: z.array(row) });
