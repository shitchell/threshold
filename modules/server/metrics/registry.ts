/** How far a value travels: with its Room, with its traveler in one Game, or with its traveler through the Realm. */
export type Scope = 'room' | 'game' | 'realm' | 'shared';

/** One definition of a metric, as the Realm holds it. Once made it is neither changed nor deleted. */
export interface Definition {
  /** What it is known by: a built-in by its name, a Game's own as `<game>:<name>`, a shared one by its name and kind together. */
  readonly id: string;
  /** What a traveler's value of it is kept under: its id, or for a definition that superseded another, an id of its own. */
  readonly key: string;
  readonly name: string;
  readonly kind: string;
  readonly scope: Scope;
  /** The Game that alone writes it. A built-in and a shared metric have none: whoever uses one writes it. */
  readonly owner?: string;
  /** The key of the definition whose place it took. */
  readonly supersedes?: string;
}

/** What a Game declares of one metric. */
export interface Declared {
  game: string;
  name: string;
  kind: string;
  scope: Scope;
}

/** The metrics every Realm has, which a Game uses and never declares; `score` is the count every Room keeps. */
const BUILT_IN = [
  { id: 'health', key: 'health', name: 'health', kind: 'bounded', scope: 'realm' },
  { id: 'height', key: 'height', name: 'height', kind: 'length', scope: 'realm' },
  { id: 'score', key: 'score', name: 'score', kind: 'count', scope: 'room' },
] as const satisfies readonly Definition[];

/** Whether a Game may declare a metric of this name: every name but a built-in's that the contract keeps from it. */
export const builtIn = (name: string): boolean => name === 'health' || name === 'height';

/**
 * The Realm's definitions of metrics, append-only: `declare` adds one and never changes or deletes one. Declared again
 * with the same meaning, a metric is the definition held; with another kind or scope it is a new definition, which
 * supersedes the old and keeps its values apart from the old one's. A shared metric is matched by name and kind, so
 * two Games that ask for both hold one definition, and a Game that asks for another kind holds another metric.
 */
export function registry() {
  const held: Definition[] = BUILT_IN.map((definition) => Object.freeze({ ...definition }));
  const find = (id: string) => held.filter((definition) => definition.id === id).at(-1);

  return {
    declare({ game, name, kind, scope }: Declared): Definition {
      if (builtIn(name)) throw new Error(`${name} is built in: a Game uses it and declares none`);
      const id = scope === 'shared' ? `shared/${name}/${kind}` : `${game}:${name}`;
      const latest = find(id);
      if (latest !== undefined && latest.kind === kind && latest.scope === scope) return latest;
      const versions = held.filter((definition) => definition.id === id).length;
      const definition: Definition = Object.freeze({
        id,
        key: latest === undefined ? id : `${id}#${versions + 1}`,
        name,
        kind,
        scope,
        ...(scope === 'shared' ? {} : { owner: game }),
        ...(latest === undefined ? {} : { supersedes: latest.key }),
      });
      held.push(definition);
      return definition;
    },
    /** The definition of this id that stands now. */
    find,
    /** Every definition ever made here, in the order they were made. */
    all: (): readonly Definition[] => held,
  };
}

export type Registry = ReturnType<typeof registry>;
