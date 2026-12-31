import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { parse } from '../../shared/units';
import type { Diagnostic } from '../diagnostics';
import { verbs } from './verb';

const LITRES_IN_A_CUBIC_METRE = 1000;

/**
 * What the server reads of `library/items/<id>/definition.json`: its name; its tags, and what a tag implies; its
 * affordances, each a verb and what it confers; the state a new instance starts with; its dimensions in metres and its
 * mass in kilograms; its material; of one that holds others, what it accepts by tag and its capacity as a volume; and
 * its own words for a use that nothing gives a meaning to (`v0:D19`).
 * A key that is not among these is kept as it was written (`v0:P11`).
 */
const shape = z.looseObject({
  name: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  implies: z.record(z.string(), z.array(z.string().min(1))).default({}),
  affordances: z.array(z.looseObject({ verb: z.string().min(1), confers: z.record(z.string(), z.number()).default({}) })).default([]),
  state: z.record(z.string(), z.unknown()).default({}),
  dimensions: z.tuple([z.number().positive(), z.number().positive(), z.number().positive()]),
  mass: z.number().nonnegative(),
  material: z.string().min(1),
  container: z.looseObject({ accepts: z.array(z.string().min(1)).optional(), capacity: z.string() }).optional(),
  cantUse: z.string().min(1).optional(),
});

/** One thing an item lets its holder do: a verb, and what a use confers. One whose verb the server does not know is inert. */
export interface Affordance {
  readonly verb: string;
  readonly confers: Readonly<Record<string, number>>;
  readonly inert: boolean;
}

/** One item as the library defines it: there is one definition an item, whatever Game it is in (`v0:D9`). */
export interface Definition {
  /** Its id: the name of its folder. */
  readonly id: string;
  readonly name: string;
  /** Its id, its own tags, and every tag those imply. */
  readonly tags: readonly string[];
  readonly affordances: readonly Affordance[];
  /** The state a new instance starts with. */
  readonly state: Readonly<Record<string, unknown>>;
  /** In litres. */
  readonly volume: number;
  /** In kilograms. */
  readonly mass: number;
  readonly material: string;
  /** Of an item that holds others: the tags it accepts, where it accepts only some, and its capacity in litres. */
  readonly container?: { readonly accepts?: readonly string[]; readonly capacity: number };
  /** Its own words for a use that nothing here gives a meaning to: said where the Game has none for it, before the Game's `messages.cantUse`. */
  readonly cantUse?: string;
  /** The file as it was written, with every key the server does not read. */
  readonly written: Readonly<Record<string, unknown>>;
}

/** A tag, and every tag it implies through the table, however far. */
function closure(tags: readonly string[], implies: ReadonlyMap<string, readonly string[]>): string[] {
  const all = new Set<string>();
  const open = [...tags];
  for (let tag = open.shift(); tag !== undefined; tag = open.shift()) {
    if (all.has(tag)) continue;
    all.add(tag);
    open.push(...(implies.get(tag) ?? []));
  }
  return [...all];
}

const refused = (id: string, why: string): Diagnostic => ({ level: 'error', code: 'item-refused', message: `the item ${id} is not loaded: ${why}`, hint: `see library/items/apple/definition.json for a definition that loads` });

/**
 * The items of a library folder, each read from `items/<id>/definition.json`, and what reading them has to report. A
 * definition whose shape does not hold is not loaded, and says why. What a tag implies holds in the whole library,
 * whichever definition wrote it. An affordance whose verb the server does not know is kept, inert, with one warning.
 */
export function readItems(library: string): { definitions: Map<string, Definition>; diagnostics: Diagnostic[] } {
  const folder = join(library, 'items');
  const diagnostics: Diagnostic[] = [];
  const read: { id: string; written: Record<string, unknown>; held: z.infer<typeof shape>; capacity: number | undefined }[] = [];
  const ids = existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() && existsSync(join(folder, entry.name, 'definition.json')) ? [entry.name] : [])) : [];

  for (const id of ids.sort()) {
    if (id.startsWith('\u001f')) {
      diagnostics.push(refused(JSON.stringify(id), 'an id that starts with a control character is kept for the travelers'));
      continue;
    }
    let written: unknown;
    try {
      written = JSON.parse(readFileSync(join(folder, id, 'definition.json'), 'utf8'));
    } catch (thrown) {
      diagnostics.push(refused(id, `its file is no JSON: ${thrown instanceof Error ? thrown.message : String(thrown)}`));
      continue;
    }
    const held = shape.safeParse(written);
    if (!held.success) {
      diagnostics.push(refused(id, held.error.issues.map((issue) => `${issue.path.join('.') || 'the file'}: ${issue.message}`).join('; ')));
      continue;
    }
    const capacity = held.data.container === undefined ? undefined : parse(held.data.container.capacity);
    if (capacity !== undefined && capacity.dimension !== 'volume') {
      diagnostics.push(refused(id, `container.capacity is ${JSON.stringify(held.data.container?.capacity)}, which is no volume such as 2L`));
      continue;
    }
    if (held.data.container !== undefined && capacity === undefined) {
      diagnostics.push(refused(id, `container.capacity is ${JSON.stringify(held.data.container.capacity)}, which is no volume such as 2L`));
      continue;
    }
    read.push({ id, written: written as Record<string, unknown>, held: held.data, capacity: capacity?.value });
  }

  const implies = new Map<string, string[]>();
  for (const { held } of read) for (const [tag, implied] of Object.entries(held.implies)) implies.set(tag, [...(implies.get(tag) ?? []), ...implied]);

  const definitions = new Map<string, Definition>();
  for (const { id, written, held, capacity } of read) {
    const affordances = held.affordances.map(({ verb, confers }) => ({ verb, confers, inert: !verbs.has(verb) }));
    for (const { verb } of affordances.filter(({ inert }) => inert)) {
      diagnostics.push({ level: 'warning', code: 'item-unknown-verb', message: `the item ${id} affords ${verb}, a verb this server does not know: the affordance does nothing`, hint: `the verbs it knows: ${[...verbs.keys()].join(', ')}` });
    }
    const [width, depth, height] = held.dimensions;
    definitions.set(id, {
      id,
      name: held.name,
      tags: closure([id, ...held.tags], implies),
      affordances,
      state: held.state,
      volume: width * depth * height * LITRES_IN_A_CUBIC_METRE,
      mass: held.mass,
      material: held.material,
      ...(held.container === undefined || capacity === undefined ? {} : { container: { ...(held.container.accepts === undefined ? {} : { accepts: held.container.accepts }), capacity } }),
      ...(held.cantUse === undefined ? {} : { cantUse: held.cantUse }),
      written,
    });
  }
  return { definitions, diagnostics };
}
