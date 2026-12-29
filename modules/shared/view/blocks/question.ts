import { z } from 'zod';

/** The yes-or-no question that is open for this traveler, in the Game's lines. */
export default z.looseObject({ kind: z.literal('question'), say: z.array(z.string()) });
