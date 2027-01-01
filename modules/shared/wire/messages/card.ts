import { z } from 'zod';

/** One trigger that entering would raise about this traveler at once: what it raises, and the value of theirs that meets its test. */
export const warning = z.object({ raise: z.string(), metric: z.string(), value: z.union([z.number(), z.boolean()]) });

/** One live Room behind a door: its join code, where it is in its life, and how many play and watch. */
export const live = z.object({ code: z.string(), status: z.string(), playing: z.number(), watching: z.number() });

/** One effect of a rule's dry run, as the door words it: the metric it moves and by how much, or what it sets it to. */
const tried = z.object({ effect: z.string(), metric: z.string().optional(), by: z.union([z.number(), z.string()]).optional(), value: z.union([z.number(), z.boolean()]).optional() });

/**
 * What one conferral of a use means behind a door, the amount in the Game's units: `nothing`; a `stock` word, and whom
 * it is on where that is not the user; the `example` a rule's dry run gave, or `rule` alone where it gave none; a
 * `blow`, with the material of each kind of thing it can meet and whether that breaks; `afflict`, a condition. A
 * meaning a step gives holds `during` that step, and one that holds once says for how long it is spent.
 */
export const meaning = z.object({
  confers: z.string(),
  amount: z.number(),
  kind: z.enum(['nothing', 'stock', 'example', 'rule', 'blow', 'afflict']),
  word: z.string().optional(),
  on: z.string().optional(),
  effects: z.array(tried).optional(),
  materials: z.array(z.object({ of: z.string(), name: z.string(), breaks: z.boolean() })).optional(),
  during: z.string().optional(),
  once: z.string().optional(),
});

/** One use of an item a traveler carries, as it is behind a door: the verb, what it is aimed at, that it spends nothing of the item there, the Game's words where it refuses the use, and what each conferral means. */
export const carried = z.object({ item: z.string(), verb: z.string(), aim: z.array(z.string()).optional(), free: z.boolean(), refused: z.string().optional(), meanings: z.array(meaning) });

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
    /** Whose health the Game's is, and its ceiling there; absent where health does not matter. */
    health: z.object({ ceiling: z.number(), mode: z.enum(['real', 'borrowed']) }).optional(),
    /** What could be gained: the items the Game lays, counted by name. */
    placed: z.array(z.object({ item: z.string(), count: z.number() })),
    /** Each use of each item this traveler carries. */
    carried: z.array(carried),
    /** The conditions that act there: each with how fast its clock runs and what a tick confers, in the Game's units. */
    conditions: z.array(z.object({ name: z.string(), pace: z.string(), confers: z.record(z.string(), z.number()) })),
    warnings: z.array(warning),
    rooms: z.array(live),
  }),
});

export type Card = z.infer<typeof card>;
export type Warning = z.infer<typeof warning>;
export type Live = z.infer<typeof live>;
export type Carried = z.infer<typeof carried>;
export type Meaning = z.infer<typeof meaning>;
