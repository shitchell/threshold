import { verbs } from '../items/verb';
import type { Reason } from './judge';
import type { Library } from './library';
import { nearest } from './nearest';
import type { Def, World } from './shape';
import { tests } from './uses';

/** What step 5 found: how many names resolved, how many did not, why the Game is refused, and what it loads with. */
export interface Named {
  resolved: number;
  unresolved: number;
  reasons: Reason[];
  warnings: Reason[];
}

/** The commands every list has whatever the Game: an action of that key could never be sent. */
const STOCK = ['look', 'inventory', 'mailbox', 'leave', 'door', 'enter', 'takeover', 'start', 'rematch'];

/**
 * Step 5 of the loader: every name a Game writes is resolved (ARCHITECTURE.md section 2, item 6). A name that changes a
 * rule or state — an item, a piece, a condition, a metric, a place — and resolves to nothing refuses the Game as
 * `unknown-name`, with the nearest valid id. A name that only changes presentation — a sound, a material's reaction, an
 * override of a piece — falls back and is a warning (`fallback`). A key of `interpret`, `refuse` or `free` that nothing
 * installed confers or is, is a warning (`unused`): a Game may be written for what a Realm installs later. An action
 * whose key is a stock command, or a step of the Game's rounds that takes an input, is refused: it could never be sent.
 * A world of a kind that is not built is passed over, as every check that needs a piece that is not built is: `built`
 * says which kinds are. A condition with `while` is the Game's own, and no name of the library.
 */
export function names(def: Def, library: Library, built: (kind: string) => boolean): Named {
  const found: Named = { resolved: 0, unresolved: 0, reasons: [], warnings: [] };
  const near = (name: string, valid: readonly string[], family: string): string => {
    const one = nearest(name, [...valid]);
    return one === undefined ? `no ${family} is installed` : `did you mean ${one}?`;
  };
  const needs = (at: string, family: string, name: string, valid: readonly string[]): void => {
    if (valid.includes(name)) found.resolved++;
    else {
      found.unresolved++;
      found.reasons.push({ code: 'unknown-name', message: `${at}: no ${family} ${JSON.stringify(name)}`, hint: near(name, valid, family) });
    }
  };
  const prefers = (at: string, family: string, name: string, valid: readonly string[], instead: string): void => {
    if (valid.includes(name)) found.resolved++;
    else {
      found.unresolved++;
      found.warnings.push({ code: 'fallback', message: `${at}: the ${family} ${name} was not found, and falls back to ${instead}`, hint: near(name, valid, family) });
    }
  };
  const asked = (at: string, what: string, name: string, valid: readonly string[]): void => {
    if (!valid.includes(name)) found.warnings.push({ code: 'unused', message: `${at}: nothing installed ${what} ${name}, so it is never asked for`, hint: near(name, valid, 'such name') });
  };

  const items = [...library.items.keys()];
  const pieces = [...library.shared.pieces.keys()];
  const materials = [...new Set([...library.shared.materials.keys(), ...Object.keys(def.materials ?? {})])];
  const metrics = [...new Set([...Object.keys(def.metrics ?? {}), 'health', 'height', 'score'])];

  const worlds: [string, World | undefined][] = [['world', def.world], ['views.stage', def.views?.stage], ['views.phone', def.views?.phone], ['views.desktop', def.views?.desktop]];
  for (const [where, world] of worlds) {
    if (world === undefined || !built(world.kind)) continue;
    const things = Object.entries(world.things ?? {});
    const places = world.kind === 'text' ? Object.keys(world.places) : [];
    if (world.kind === 'text') {
      needs(`${where}.start`, 'place', world.start, places);
      for (const [place, { exits = {} }] of Object.entries(world.places)) for (const [exit, to] of Object.entries(exits)) needs(`${where}.places.${place}.exits.${exit}`, 'place', to, places);
    }
    if (world.kind === 'side-view') for (const [mark, entry] of Object.entries(world.legend)) if (typeof entry === 'string') needs(`${where}.legend.${mark}`, 'piece', entry, pieces);
    for (const [id, thing] of things) {
      const at = `${where}.things.${id}`;
      if (thing.item !== undefined) needs(`${at}.item`, 'item', thing.item, items);
      if (thing.piece !== undefined) needs(`${at}.piece`, 'piece', thing.piece, pieces);
      if (thing.of !== undefined) prefers(`${at}.of`, 'material', thing.of, materials, 'the default material');
      if (world.kind === 'text' && typeof thing.at === 'string') needs(`${at}.at`, 'place', thing.at, [...places, ...things.map(([other]) => other)]);
      for (const [key, loot] of [['holds', thing.holds], ['drops', thing.drops]] as const) for (const item of Object.keys(loot?.of ?? {})) needs(`${at}.${key}.of`, 'item', item, items);
    }
  }
  for (const [at, item] of [...(def.items?.lend ?? []).map((item, n) => [`items.lend.${n}`, item] as const), ...(def.items?.prize === undefined ? [] : [['items.prize', def.items.prize] as const])]) needs(at, 'item', item, items);

  const steps = Object.entries(def.rounds?.steps ?? {});
  for (const [step, written] of steps) {
    if ('costs' in written && written.costs !== undefined) needs(`rounds.steps.${step}.costs`, 'metric', written.costs, metrics);
    if ('of' in written && written.of !== undefined) prefers(`rounds.steps.${step}.of`, 'material', written.of, materials, 'the default material');
  }
  for (const { at, test } of tests(def)) needs(`${at}.metric`, 'metric', test.metric, metrics);
  for (const [id, condition] of Object.entries(def.conditions ?? {})) if (typeof condition !== 'object' || condition.while === undefined) needs(`conditions.${id}`, 'condition', id, [...library.shared.conditions.keys()]);

  const taken = new Map<string, string>([...STOCK.map((name) => [name, 'a stock command'] as const), ...steps.flatMap(([step, { kind, label }]) => (kind === 'ask' || kind === 'poll' ? [step, ...(label === undefined ? [] : [label])] : []).map((name) => [name, 'a step of its rounds'] as const))]);
  for (const key of Object.keys(def.actions ?? {})) {
    const what = taken.get(key);
    if (what !== undefined) found.reasons.push({ code: 'unknown-name', message: `actions.${key}: ${key} is ${what}, and an action of that name could never be sent`, hint: 'give the action a name of its own' });
  }

  for (const [on, cue] of Object.entries(def.cues ?? {})) {
    const sound = typeof cue === 'string' ? cue : cue.sound;
    if (sound === undefined) continue;
    const text = typeof cue === 'string' ? library.shared.cues.get(cue)?.text : cue.text;
    if (library.sounds.has(sound)) found.resolved++;
    else {
      found.unresolved++;
      found.warnings.push({ code: 'fallback', message: `cues.${on}: the sound ${sound} was not found, and the cue falls back to ${text === undefined ? 'silence' : 'its text'}`, hint: `a sound is a file in the folder cues/${sound}/ of the library or of the Game` });
    }
  }
  for (const piece of Object.keys(def.pieces ?? {})) prefers(`pieces.${piece}`, 'piece', piece, pieces, 'nothing: no piece takes what it writes');

  const definitions = [...library.items.values()];
  const conferred = new Set([
    ...definitions.flatMap(({ affordances }) => affordances.flatMap(({ confers }) => Object.keys(confers))),
    ...[...library.shared.conditions.values()].flatMap(({ confers }) => Object.keys(confers)),
    ...worlds.flatMap(([, world]) => Object.values(world?.things ?? {}).flatMap(({ confers = {} }) => Object.keys(confers))),
    ...Object.values(def.conditions ?? {}).flatMap((condition) => (typeof condition === 'object' ? Object.keys(condition.confers ?? {}) : [])),
  ]);
  for (const key of Object.keys(def.interpret ?? {})) asked(`interpret.${key}`, 'confers', key, [...conferred]);
  for (const [step, { interpret = {} }] of steps) for (const key of Object.keys(interpret)) asked(`rounds.steps.${step}.interpret.${key}`, 'confers', key, [...conferred]);
  const usable = [...new Set([...definitions.flatMap(({ tags, affordances }) => [...tags, ...affordances.map(({ verb }) => verb)]), ...verbs.keys()])];
  for (const key of Object.keys(def.refuse ?? {})) asked(`refuse.${key}`, 'is or has', key, usable);
  for (const key of def.free ?? []) asked(`free.${key}`, 'is or has', key, usable);
  return found;
}
