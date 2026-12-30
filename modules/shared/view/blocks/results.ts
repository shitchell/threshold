import { z } from 'zod';
import { row } from './scores';

/** The results of a Room that played its last round: everyone who plays, ranked by score. */
export default z.looseObject({ kind: z.literal('results'), rows: z.array(row) });
