import { existsSync, readdirSync } from 'node:fs';
import type { Definition, Mover } from '../items';
import type { Shared } from '../items/shared';
import type { Metrics, Sheet } from '../metrics';
import { failed, type Recorded } from './records';
import type { Held, Row } from './table';

/** One effect as a rule returned it: its name, and what it was given. */
export type Given = { readonly effect: string } & Record<string, unknown>;

/** What a batch applies its effects on: its own copy of what the Room holds, and what the Room and the action are. */
export interface Ground {
  readonly held: Held;
  /** The Game's metrics: what renews with a round is read from it. */
  readonly sheet: Sheet;
  readonly metrics: Metrics;
  /** How an item changes hands here: the one place that moves one. */
  readonly items: Mover;
  /** The Game's state as it declared it: what a patch is checked against. */
  readonly declared: unknown;
  /** The ids of the things in the Room now. */
  readonly here: ReadonlySet<string>;
  /** The library: its item definitions by id, and its materials, pieces and stock cues by name. */
  readonly library: Shared & { readonly items: ReadonlyMap<string, Definition> };
  /** The names that fill `{who}`, `{target}` and `{item}`. */
  readonly names: { who: string; target: string; item: string };
  /** The ids of the things the action is about. */
  readonly about: { who: string; target: string };
  /** The Game's own cues, by name. */
  readonly cues: Readonly<Record<string, unknown>>;
  /** The Game's core answers that an effect acts by: what becomes of a traveler who is eliminated. */
  readonly core: { readonly eliminate: unknown };
}

/** What one effect is applied on: the ground of its batch, and the rule that returned the effect. */
export interface Applying extends Ground {
  /** What `once` remembers a group by; `each` is the thing the group is for, where it is for one. */
  mark(effects: unknown, each?: string): string;
  /** The thing of this id, where it is in the Room now. */
  thing(id: unknown): Row | undefined;
  /** Applies a group in order, up to the first effect that fails. */
  group(effects: unknown): Recorded[];
  /** Applies a group on a copy of its own: kept whole where no effect of it failed, and otherwise as if it had not run. */
  apart(effects: unknown): Recorded[];
}

/** One effect type, the default export of `effects/<name>.ts`: it applies the effect, and says which of its conditions decided how it ended. */
export type EffectType = (given: Given, on: Applying) => Omit<Recorded, 'effect' | 'rule'>;

const spines = new URL('../spines/', import.meta.url);

/** The folders that hold effect types: the contract's effects here, the effects of the stock commands of what a traveler holds, the effects by which a condition's clock runs and ends, and under each spine the effects that are its own, which only it returns. */
const folders = [new URL('./effects/', import.meta.url), new URL('../items/effects/', import.meta.url), new URL('../conditions/effects/', import.meta.url), ...readdirSync(spines).sort().map((spine) => new URL(`${spine}/effects/`, spines)).filter((folder) => existsSync(folder))];

/** Every effect type, found by its file: adding one adds a file there and edits none. */
const types = new Map<string, EffectType>();
for (const folder of folders) {
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')).sort()) {
    types.set(file.slice(0, -'.ts'.length), ((await import(new URL(file, folder).href)) as { default: EffectType }).default);
  }
}

/**
 * What a group is known by: the rule that returned it and what it holds, wherever it stands in the list, for a rule
 * makes its list anew for every act. In what it holds, a thing the action is about is read as its part in the action,
 * and so is the thing the group is for: it is the same group whoever it is about.
 */
function mark(effects: unknown, on: Ground, rule: string, each: string | undefined): string {
  const parts = new Map<string, string>();
  for (const [part, id] of [['{target}', on.about.target], ['{who}', on.about.who], ['{each}', each]] as const) {
    if (id !== undefined && on.here.has(id)) parts.set(id, part);
  }
  return JSON.stringify(rule) + JSON.stringify(effects, (_, value: unknown) => (typeof value === 'string' ? (parts.get(value) ?? value) : value));
}

function one(given: unknown, on: Ground, rule: string): Recorded {
  const name: unknown = (given as { effect?: unknown } | null)?.effect;
  if (typeof given !== 'object' || typeof name !== 'string') return { effect: '', rule, outcome: 'failed', reason: 'not-an-effect', data: {} };
  const type = types.get(name);
  if (type === undefined) return { effect: name, rule, outcome: 'failed', reason: 'not-built', data: {} };

  return {
    effect: name,
    rule,
    ...type(given as Given, {
      ...on,
      mark: (effects, each) => mark(effects, on, rule, each),
      thing: (id) => (typeof id === 'string' && on.here.has(id) ? on.held.things.get(id) : undefined),
      group: (effects) => applied(effects, on, rule),
      apart: (effects) => {
        const copy = structuredClone(on.held);
        const records = applied(effects, { ...on, held: copy }, rule);
        if (!records.some(failed)) Object.assign(on.held, copy);
        return records;
      },
    }),
  };
}

/**
 * Applies a list of effects in order, as `rule` returned it, and gives how each ended. It stops at the first that
 * failed. What a rule wrote in place of an effect to mean nothing is passed over.
 */
export function applied(effects: unknown, on: Ground, rule: string): Recorded[] {
  if (!Array.isArray(effects)) return [{ effect: '', rule, outcome: 'failed', reason: 'not-a-list', data: {} }];
  const records: Recorded[] = [];
  for (const given of effects) {
    if (!given) continue;
    const record = one(given, on, rule);
    records.push(record);
    if (failed(record)) break;
  }
  return records;
}
