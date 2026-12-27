import { readdirSync } from 'node:fs';
import type { Metrics } from './metrics';
import { failed, type Recorded } from './records';
import type { Held, Row } from './table';

/** One effect as a rule returned it: its name, and what it was given. */
export type Given = { readonly effect: string } & Record<string, unknown>;

/** What a batch applies its effects on: its own copy of what the Room holds, and what the Room and the action are. */
export interface Ground {
  readonly held: Held;
  readonly metrics: Metrics;
  /** The Game's state as it declared it: what a patch is checked against. */
  readonly declared: unknown;
  /** The ids of the things in the Room now. */
  readonly here: ReadonlySet<string>;
  /** The names that fill `{who}` and `{target}`. */
  readonly names: { who: string; target: string };
}

/** What one effect is applied on: the ground of its batch, and where in its rule the effect stands. */
export interface Applying extends Ground {
  /** The rule and the place in its list: what `once` remembers. */
  readonly at: string;
  /** The thing of this id, where it is in the Room now. */
  thing(id: unknown): Row | undefined;
  /** Applies a group in order, up to the first effect that fails. */
  group(effects: unknown): Recorded[];
  /** Applies a group on a copy of its own: kept whole where no effect of it failed, and otherwise as if it had not run. */
  apart(effects: unknown): Recorded[];
}

/** One effect type, the default export of `effects/<name>.ts`: it applies the effect, and says which of its conditions decided how it ended. */
export type EffectType = (given: Given, on: Applying) => Omit<Recorded, 'effect'>;

const folder = new URL('./effects/', import.meta.url);

/** Every effect type, found by its file: adding one adds a file there and edits none. */
const types = new Map<string, EffectType>();
for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts')).sort()) {
  types.set(file.slice(0, -'.ts'.length), ((await import(new URL(file, folder).href)) as { default: EffectType }).default);
}

function one(given: unknown, on: Ground, at: string): Recorded {
  const name: unknown = (given as { effect?: unknown } | null)?.effect;
  if (typeof given !== 'object' || typeof name !== 'string') return { effect: '', outcome: 'failed', reason: 'not-an-effect', data: {} };
  const type = types.get(name);
  if (type === undefined) return { effect: name, outcome: 'failed', reason: 'not-built', data: {} };

  return {
    effect: name,
    ...type(given as Given, {
      ...on,
      at,
      thing: (id) => (typeof id === 'string' && on.here.has(id) ? on.held.things.get(id) : undefined),
      group: (effects) => applied(effects, on, at),
      apart: (effects) => {
        const copy = structuredClone(on.held);
        const records = applied(effects, { ...on, held: copy }, at);
        if (!records.some(failed)) Object.assign(on.held, copy);
        return records;
      },
    }),
  };
}

/**
 * Applies a list of effects in order, as the rule at `at` returned it, and gives how each ended. It stops at the
 * first that failed. What a rule wrote in place of an effect to mean nothing is passed over, and keeps its place.
 */
export function applied(effects: unknown, on: Ground, at: string): Recorded[] {
  if (!Array.isArray(effects)) return [{ effect: '', outcome: 'failed', reason: 'not-a-list', data: {} }];
  const records: Recorded[] = [];
  for (const [index, given] of effects.entries()) {
    if (!given) continue;
    const record = one(given, on, `${at}.${index}`);
    records.push(record);
    if (failed(record)) break;
  }
  return records;
}
