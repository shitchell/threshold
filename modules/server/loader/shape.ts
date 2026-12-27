import type { Action, Condition, Core, GameDef, MetricOpts, Metrics, RoomOpts, Rounds, ThingDef, Turns } from 'threshold';
import { z } from 'zod';

/**
 * Step 1 of the loader: the shape of a Game's definition, as the contract types it. A key the contract does not have
 * is refused, because a Game must not carry something that nothing reads.
 */

const rule = z.custom<(...given: never[]) => unknown>((value) => typeof value === 'function', 'expected a function');
const duration = z.string().regex(/^\d+(\.\d+)?(s|min|h|d)$/, "expected a length of time such as '20s'");
const once = z.enum(['step', 'round', 'room']).optional();

/** The keys that lead to the first thing in `value` that `structuredClone` cannot copy; nothing where it copies all of it. */
function uncopied(value: unknown, at: string[] = []): string[] | undefined {
  try {
    structuredClone(value);
    return undefined;
  } catch {
    for (const [key, each] of typeof value === 'object' && value !== null ? Object.entries(value) : []) {
      const found = uncopied(each, [...at, key]);
      if (found !== undefined) return found;
    }
    return at;
  }
}

/** A Room starts from a copy of the Game's state, made with `structuredClone`: state that it cannot copy is refused, by where the first such value is. */
const state = z.unknown().superRefine((value, issues) => {
  const path = uncopied(value);
  if (path !== undefined) issues.addIssue({ code: 'custom', path, message: "cannot be copied, and every Room starts from a copy of the Game's state" });
});

const test = z.strictObject({ metric: z.string(), atMost: z.number().optional(), atLeast: z.number().optional(), is: z.boolean().optional() });
const when = z.union([z.strictObject({ everyone: test }), z.strictObject({ anyone: test }), z.strictObject({ everyoneAt: z.string() })]);

const target = z.union([z.string(), rule]).optional();
const action = z.strictObject({
  target,
  choose: z.union([z.array(z.string()), rule]).optional(),
  holding: z.string().optional(),
  when: rule.optional(),
  refusal: z.string().optional(),
  do: rule,
});

const stock = z.enum(['hurt', 'heal', 'eliminate', 'strike', 'weigh']);
const meaning = z.union([stock, rule, z.strictObject({ do: z.union([stock, rule]), target, once }), z.strictObject({ also: rule, target, once })]);

const loot = z.strictObject({ roll: z.union([z.number(), z.array(z.number())]), of: z.record(z.string(), z.number()) });
const thing = z.strictObject({
  piece: z.string().optional(),
  of: z.string().optional(),
  item: z.string().optional(),
  zone: z.string().optional(),
  at: z.union([z.string(), z.tuple([z.number(), z.number()])]).optional(),
  text: z.string().optional(),
  take: z.boolean().optional(),
  health: z.number().optional(),
  confers: z.record(z.string(), z.number()).optional(),
  count: z.number().optional(),
  holds: loot.optional(),
  drops: loot.optional(),
  every: duration.optional(),
});
const things = z.record(z.string(), thing).optional();

const world = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('side-view'),
    map: z.array(z.string()),
    legend: z.record(z.string(), z.union([z.string(), thing])),
    things,
    avatar: z.strictObject({ airJumps: z.number().optional() }).optional(),
  }),
  z.strictObject({ kind: z.literal('first-person'), size: z.string().regex(/^\d+(\.\d+)?m$/), things }),
  z.strictObject({ kind: z.literal('arena'), layout: z.string().optional(), things }),
  z.strictObject({
    kind: z.literal('text'),
    start: z.string(),
    places: z.record(z.string(), z.strictObject({ text: z.string(), exits: z.record(z.string(), z.string()).optional() })),
    things,
  }),
  z.strictObject({ kind: z.literal('hall'), doors: z.array(z.string()).optional(), things }),
  z.strictObject({ kind: z.literal('placards'), things }),
]);

const entry = z.union([
  z.string(),
  z.looseObject({ question: z.string().optional(), choices: z.array(z.string()).optional(), right: z.number().optional() }),
]);

const everyStep = {
  label: z.string().optional(),
  lasts: duration.optional(),
  until: when.optional(),
  on: z.record(z.string(), rule).optional(),
  interpret: z.record(z.string(), meaning).optional(),
};
const step = z.union([
  z.strictObject({ ...everyStep, kind: z.literal('ask'), question: z.union([z.string(), z.strictObject({ draw: z.array(z.string()) })]).optional(), accept: rule.optional() }),
  z.strictObject({
    ...everyStep,
    kind: z.literal('poll'),
    question: z.string().optional(),
    choices: z.union([z.array(z.string()), z.string()]).optional(),
    right: z.number().optional(),
    notOwn: z.boolean().optional(),
    costs: z.string().optional(),
    of: z.string().optional(),
    audience: z.number().optional(),
  }),
  z.strictObject({ ...everyStep, kind: z.literal('reveal') }),
  z.strictObject({ ...everyStep, kind: z.undefined().optional() }),
]);

const rounds = z.strictObject({
  count: z.number().optional(),
  each: z.union([z.array(entry), z.strictObject({ draw: z.array(entry) })]).optional(),
  bestOf: z.number().optional(),
  wonBy: z.enum(['last-standing', 'last-team-standing']).optional(),
  lasts: duration.optional(),
  onTimeout: z.enum(['most-standing', 'draw']).optional(),
  steps: z.record(z.string(), step).optional(),
});

const turns = z.strictObject({ lasts: duration.optional(), onTimeout: z.string().optional(), away: z.string().optional() });

const metricOpts = z.strictObject({
  start: z.union([z.number(), z.boolean()]).optional(),
  range: z.tuple([z.number(), z.number()]).optional(),
  scope: z.enum(['room', 'game', 'realm', 'shared']).optional(),
  renew: z.literal('round').optional(),
  visible: z.enum(['everyone', 'owner']).optional(),
  drift: z.strictObject({ by: z.number(), every: duration }).optional(),
});
const metric = z.strictObject({ kind: z.string(), opts: metricOpts });

const condition = z.strictObject({
  endsOn: z.string().optional(),
  while: test.optional(),
  pace: z.union([duration, z.enum(['action', 'turn', 'round'])]).optional(),
  confers: z.record(z.string(), z.number()).optional(),
});

/** The words `core` takes for each moment, where the answer is a word. */
export const coreWords = {
  enter: ['lobby', 'seat', 'anytime', 'watch'],
  exit: ['leave', 'forfeit'],
  eliminate: ['na', 'spectate', 'respawn', 'out-until-next-round', 'leave'],
  acquire: ['na', 'inventory'],
  vitality: ['na', 'health'],
  resolve: ['na', 'by-score'],
} as const;

const core = z.strictObject({
  enter: z.enum(coreWords.enter).optional(),
  exit: z.enum(coreWords.exit).optional(),
  eliminate: z.enum(coreWords.eliminate).optional(),
  acquire: z.union([z.enum(coreWords.acquire), z.strictObject({ limit: z.string().regex(/^\d+(\.\d+)?(kg|L)$/) })]).optional(),
  vitality: z.union([z.enum(coreWords.vitality), z.strictObject({ ceiling: z.number().optional(), mode: z.enum(['real', 'borrowed']).optional() })]).optional(),
  resolve: z.union([z.enum(coreWords.resolve), z.strictObject({ when, outcome: z.looseObject({}).optional() }), rule]).optional(),
});

const room = z.strictObject({
  keep: z.enum(['until-empty', 'until-resolved', 'forever']).optional(),
  many: z.boolean().optional(),
  judge: z.enum(['arrival', 'tick-start']).optional(),
});

const messages = z.strictObject(
  Object.fromEntries(
    ['cantUse', 'notYourTurn', 'noneLeft', 'doesNotFit', 'notATarget', 'notHolding', 'alreadyUsed', 'notHere', 'noExit'].map((name) => [name, z.string().optional()]),
  ),
);

const definition = z.strictObject({
  name: z.string().optional(),
  blurb: z.string().optional(),
  players: z.union([z.number(), z.tuple([z.number(), z.number()])]).optional(),
  teams: z.union([z.number(), z.strictObject({ count: z.number().optional(), friendlyFire: z.boolean().optional() })]).optional(),
  room: room.optional(),
  needs: z.array(z.enum(['realm.games', 'travel', 'server.status'])).optional(),
  listed: z.boolean().optional(),

  world: world.optional(),
  rounds: rounds.optional(),
  turns: z.union([z.literal('alternate'), turns]).optional(),

  state: state.optional(),
  metrics: z.record(z.string(), metric).optional(),

  actions: z.record(z.string(), action).optional(),
  on: z.record(z.string(), z.union([rule, z.record(z.string(), rule)])).optional(),
  interpret: z.record(z.string(), meaning).optional(),
  refuse: z.record(z.string(), z.string()).optional(),
  free: z.array(z.string()).optional(),
  conditions: z.record(z.string(), z.union([z.boolean(), condition])).optional(),
  triggers: z.array(test.extend({ raise: z.string() })).optional(),
  items: z.strictObject({ lend: z.array(z.string()).optional(), prize: z.string().optional() }).optional(),
  features: z.array(z.literal('exchange')).optional(),

  core: core.optional(),

  look: z.union([z.string(), z.array(z.string())]).optional(),
  hud: z.record(z.string(), z.unknown()).optional(),
  cues: z
    .record(z.string(), z.union([z.string(), z.strictObject({ sound: z.string().optional(), visual: z.string().optional(), tint: z.string().optional(), text: z.string().optional(), lasts: duration.optional() })]))
    .optional(),
  materials: z.record(z.string(), z.strictObject({ from: z.string().optional(), look: z.string().optional(), tint: z.string().optional() })).optional(),
  pieces: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
  messages: messages.optional(),
  camera: z.string().optional(),
  views: z.strictObject({ stage: world.optional(), phone: world.optional(), desktop: world.optional() }).optional(),
});

/** What `game()` and `extend()` return. */
export const loadable = z.strictObject({ def: definition });

/** A definition whose shape holds. */
export type Def = z.infer<typeof definition>;
export type World = z.infer<typeof world>;
export type Thing = z.infer<typeof thing>;

/** True where two types have the same keys. */
type SameKeys<A, B> = [keyof A] extends [keyof B] ? ([keyof B] extends [keyof A] ? true : never) : never;
type Holds<T extends true> = T;

/** The compiler holds the schema to the contract: a key that one of the two gains and the other lacks is a type error here. */
export type InStep = [
  Holds<SameKeys<Def, GameDef<unknown, Metrics>>>,
  Holds<SameKeys<z.infer<typeof core>, Core<unknown, Metrics>>>,
  Holds<SameKeys<z.infer<typeof rounds>, Rounds<unknown, Metrics>>>,
  Holds<SameKeys<z.infer<typeof turns>, Turns>>,
  Holds<SameKeys<z.infer<typeof room>, RoomOpts>>,
  Holds<SameKeys<Thing, ThingDef>>,
  Holds<SameKeys<z.infer<typeof action>, Action<unknown, Metrics>>>,
  Holds<SameKeys<z.infer<typeof condition>, Condition<Metrics>>>,
  Holds<SameKeys<z.infer<typeof metricOpts>, MetricOpts<unknown>>>,
];
