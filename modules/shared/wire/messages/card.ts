import { z } from 'zod';

/** One trigger that entering would raise about this traveler at once: what it raises, and the value of theirs that meets its test. */
export const warning = z.object({ raise: z.string(), metric: z.string(), value: z.union([z.number(), z.boolean()]) });

/** One live Room behind a door: its join code, where it is in its life, and how many play and watch. */
export const live = z.object({ code: z.string(), status: z.string(), playing: z.number(), watching: z.number() });

/** A door card: what entering would mean for this traveler, from data alone. */
export const card = z.looseObject({
  type: z.literal('card'),
  card: z.looseObject({
    /** The door's label. */
    name: z.string(),
    /** The Game's id: what `enter` takes. */
    game: z.string(),
    blurb: z.string().optional(),
    players: z.tuple([z.number(), z.number()]),
    /** The six core answers, each moment with its answer in words, in the loader's order. */
    answers: z.array(z.tuple([z.string(), z.string()])),
    /** How long a Room of it is kept. */
    keep: z.string(),
    warnings: z.array(warning),
    rooms: z.array(live),
  }),
});

export type Card = z.infer<typeof card>;
export type Warning = z.infer<typeof warning>;
export type Live = z.infer<typeof live>;
