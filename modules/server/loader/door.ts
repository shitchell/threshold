import type { Card } from '../../shared/wire/messages/card';
import type { Options } from '../conditions/policy';
import { DEFAULT_MATERIAL } from '../items/shared';
import { verbs } from '../items/verb';
import { WRITE_IT } from '../spines/answers';
import type { Loaded } from './judge';
import type { Library } from './library';
import { tried } from './sample';
import type { Def } from './shape';

/** What a door card says of a Game from data alone (ARCHITECTURE.md 6.5): whose health it is, what could be gained, what each carried item means, the conditions honoured. */
export type Door = Pick<Card['card'], 'health' | 'placed' | 'carried' | 'conditions'>;
type Carried = Door['carried'][number];
type Meant = Carried['meanings'][number];

/** Whose health a Game's is, and on what ceiling: nothing where its vitality is `na`. Real where the Room is kept forever, borrowed otherwise, unless the Game says. */
export function healthOf(vitality: unknown, keep: string | undefined): Door['health'] {
  if (vitality === undefined || vitality === 'na' || vitality === WRITE_IT) return undefined;
  const written = typeof vitality === 'object' && vitality !== null ? (vitality as { ceiling?: number; mode?: 'real' | 'borrowed' }) : {};
  return { ceiling: written.ceiling ?? 100, mode: written.mode ?? (keep === 'forever' ? 'real' : 'borrowed') };
}

/** A Game's own word on a condition, with no Realm to ask: `true` or options honour it. */
const declared = (def: Def | undefined) => (id: string): Options | undefined => {
  const said = def?.conditions?.[id];
  return said === true ? {} : typeof said === 'object' ? said : undefined;
};

/**
 * Step 7 of the loader, and the part of every door card that needs no Room: amounts in the Game's units; the items it
 * lays, counted; and for each item `carrying` names, each use of it — refused in the Game's words, or what each
 * conferral means there: the meaning a step gives it while that step runs, the Game's, else the unasked one; a stock
 * word as itself, a rule by its dry run (`tried`). `honours` is the policy chain for conditions: the Game's own word
 * where there is no Realm to ask.
 */
export function door(loaded: Loaded, library: Pick<Library, 'items' | 'shared'>, carrying: readonly string[], honours: (id: string) => Options | undefined = declared(loaded.def)): Door {
  const def: Def = loaded.def ?? {};
  const health = healthOf(loaded.answers?.vitality.answer, loaded.keep);
  const scale = health === undefined ? 1 : health.ceiling / 100;
  const inUnits = (confers: Readonly<Record<string, number>>) => Object.fromEntries(Object.entries(confers).map(([key, amount]) => [key, key === 'damage' || key === 'vitality' ? amount * scale : amount]));
  const things = Object.values(def.world?.things ?? {});

  const placed = new Map<string, number>();
  for (const { item } of things) if (item !== undefined) placed.set(library.items.get(item)?.name ?? item, (placed.get(library.items.get(item)?.name ?? item) ?? 0) + 1);

  const conditions = [...library.shared.conditions].flatMap(([id, condition]) => {
    const options = honours(id);
    return options === undefined ? [] : [{ name: condition.name, pace: options.pace ?? (def.rounds === undefined ? 'action' : 'round'), confers: options.confers ?? inUnits(condition.confers) }];
  });

  const material = (name: string | undefined) => {
    const of = name !== undefined && library.shared.materials.has(name) ? name : DEFAULT_MATERIAL;
    return { name: of, breaks: library.shared.materials.get(of)?.breaks ?? false };
  };
  const steps = Object.entries(def.rounds?.steps ?? {});
  const cards = steps.flatMap(([, step]) => (step.kind === 'poll' ? [material(step.of ?? library.shared.pieces.get('card')?.material)] : []));
  const lying = things.filter((thing) => thing.item === undefined);
  /** What a blow can meet behind the door, as the Room's `strike` reads it: a poll's cards; each thing laid that has no health, of the material it was laid of; and each item laid, which has no health and is of its definition's material. */
  const struck = [
    ...cards.map((each) => ({ of: 'card', ...each })),
    ...lying.filter((thing) => thing.health === undefined).map((thing) => ({ of: 'thing', ...material(thing.of) })),
    ...things.flatMap(({ item }) => library.items.get(item ?? '') ?? []).map((definition) => ({ of: 'thing', ...material(definition.material) })),
  ];
  const distinct = struck.filter((each, at) => struck.findIndex((other) => other.of === each.of && other.name === each.name) === at);

  /** The unasked meaning of a conferral (R3), as `items/use.ts` gives it in a Room: nothing listed, where it means nothing here. */
  const unasked = (confers: string, amount: number): Meant[] => {
    if (confers === 'vitality') return health === undefined ? [] : [{ confers, amount, kind: 'stock', word: 'heal' }];
    if (confers === 'damage') {
      const hurts = [...(health === undefined ? [] : ['traveler']), ...(lying.some((thing) => thing.health !== undefined) ? ['thing'] : [])];
      return [...(distinct.length === 0 ? [] : [{ confers, amount, kind: 'blow' as const, materials: distinct }]), ...hurts.map((on) => ({ confers, amount, kind: 'stock' as const, word: 'hurt', on }))];
    }
    return library.shared.conditions.has(confers) && honours(confers) !== undefined ? [{ confers, amount, kind: 'afflict' }] : [];
  };

  const carried = carrying.flatMap((id) => {
    const definition = library.items.get(id);
    if (definition === undefined) return [];
    return definition.affordances.filter(({ inert }) => !inert).map(({ verb, confers }): Carried => {
      const names = [...definition.tags, verb];
      const refused = names.find((name) => Object.hasOwn(def.refuse ?? {}, name));
      const free = names.some((name) => def.free?.includes(name) === true);
      if (refused !== undefined) return { item: definition.name, verb, free, refused: def.refuse?.[refused] ?? '', meanings: [] };
      const aims: string[] = [];
      const meanings = Object.entries(inUnits(confers)).flatMap(([key, amount]): Meant[] => {
        /** A meaning as the Game wrote it — a stock word, a rule, or either with a limit and targets of its own; `also` keeps the unasked one. */
        const worded = (meaning: unknown, during?: string): Meant[] => {
          const options = typeof meaning === 'object' && meaning !== null ? (meaning as { do?: unknown; also?: unknown; target?: unknown; once?: string }) : {};
          const said = typeof meaning === 'object' ? (options.also ?? options.do) : meaning;
          if (typeof options.target === 'string') aims.push(options.target);
          else if (options.target !== undefined) aims.push('target');
          const when = { ...(during === undefined ? {} : { during }), ...(options.once === undefined ? {} : { once: options.once }) };
          const effects = tried(said, def, { amount, item: { id: definition.id, name: definition.name, tags: definition.tags }, ...(during === undefined ? {} : { step: during }) });
          const own: Meant = typeof said === 'string' ? { confers: key, amount, kind: 'stock', word: said, ...when } : effects === undefined ? { confers: key, amount, kind: 'rule', ...when } : { confers: key, amount, kind: 'example', effects, ...when };
          return [...(options.also === undefined ? [] : unasked(key, amount)), own];
        };
        const during = steps.flatMap(([step, { interpret = {} }]) => (Object.hasOwn(interpret, key) ? worded(interpret[key], step) : []));
        const whole = Object.hasOwn(def.interpret ?? {}, key) ? worded(def.interpret?.[key]) : unasked(key, amount);
        const listed = [...during, ...whole];
        return listed.length === 0 ? [{ confers: key, amount, kind: 'nothing' }] : listed;
      });
      for (const each of meanings) {
        if (each.kind === 'blow') aims.push(...(each.materials ?? []).map(({ of }) => of));
        if (each.on !== undefined) aims.push(each.on);
      }
      const aim = verbs.get(verb)?.aimed === true ? [...new Set(aims.length === 0 ? ['target'] : aims)] : undefined;
      return { item: definition.name, verb, free, meanings, ...(aim === undefined ? {} : { aim }) };
    });
  });

  return { ...(health === undefined ? {} : { health }), placed: [...placed].map(([item, count]) => ({ item, count })), carried, conditions };
}
