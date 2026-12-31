import { z } from 'zod';

/** One item a traveler carries: its instance, the id of its definition, and its name. */
export const item = z.object({ id: z.string(), type: z.string(), name: z.string() });

export type Item = z.infer<typeof item>;

/** What the traveler carries: theirs in every Game, on every surface of theirs. */
export default z.looseObject({ kind: z.literal('inventory'), items: z.array(item) });
