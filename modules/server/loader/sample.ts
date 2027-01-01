import { travelerId } from '../../shared/ids';
import { dropped } from '../dispatch/dropped';
import type { Def } from './shape';

/** One effect a rule returned in its dry run, with what the door words of it: the metric it moves and by how much, or what it sets it to. */
export interface Tried {
  effect: string;
  metric?: string;
  by?: number | string;
  value?: number | boolean;
}

/** What the dry run is about: the amount conferred, the health of who it is about, the step it holds in, the item that is used. */
export interface Given {
  amount?: number;
  health?: number;
  step?: string;
  item?: { id: string; name: string; tags: readonly string[] };
}

/**
 * The effects of a list a rule returned, with those of each group in its place. What a rule wrote in place of an effect
 * to mean nothing is passed over, as the dispatcher passes it over. Nothing is given back for what is no list of
 * effects — a promise is none, as the answer or at a place in it: a batch refuses the rule that answers so.
 */
function listed(returned: unknown): Tried[] | undefined {
  if (!Array.isArray(returned)) return undefined;
  const all: Tried[] = [];
  for (const each of returned as unknown[]) {
    if (!each) continue;
    const { effect, effects, metric, by, value } = (typeof each === 'object' ? each : {}) as Record<string, unknown>;
    const own = Array.isArray(effects) ? listed(effects) : typeof effect !== 'string' ? undefined : [{ effect, ...(typeof metric === 'string' ? { metric } : {}), ...(typeof by === 'number' || typeof by === 'string' ? { by } : {}), ...(typeof value === 'number' || typeof value === 'boolean' ? { value } : {}) }];
    if (own === undefined) return undefined;
    all.push(...own);
  }
  return all;
}

/**
 * The dry run of a rule where there is no Room to run it in — at a door, and in `threshold check`: the rule is given
 * one traveler who has just come in, with each metric of the Game at its start, a copy of the Game's state and the
 * first entry of its rounds, and what it returns is read and never applied. A rule is pure, so this is what it would
 * do for such a traveler. Nothing is given back for a rule that throws or answers what is no list of effects, or for
 * what is no function. The call is under no batch, so it takes here what a batch takes: what the rule throws, and what
 * every promise in its answer comes to.
 */
export function tried(rule: unknown, def: Def, given: Given = {}): Tried[] | undefined {
  if (typeof rule !== 'function') return undefined;
  const starts = Object.fromEntries(Object.entries(def.metrics ?? {}).map(([name, { kind, opts }]) => [name, opts.start ?? (kind === 'flag' ? false : 0)]));
  const basics = { ...starts, health: given.health ?? 0, height: 0, score: 0, contents: [], is: (): boolean => false };
  const nothing = { ...basics, id: '', kind: 'nothing', name: 'nothing', get opponent(): unknown { return nothing; } };
  const who = { ...basics, id: travelerId('you'), kind: 'traveler', name: 'you', opponent: nothing };
  const tags = given.item?.tags ?? [];
  const item = given.item === undefined ? nothing : { ...basics, id: given.item.id, kind: given.item.id, name: given.item.name, is: (tag: string) => tags.includes(tag), opponent: nothing };
  const each = def.rounds?.each;
  const [entry] = Array.isArray(each) ? each : (each?.draw ?? []);
  const things = (kind?: string) => (kind === undefined || kind === who.kind || kind === who.id ? [who] : []);
  try {
    const c = { who, target: who, item, amount: given.amount ?? 0, choice: '', state: structuredClone(def.state), round: 1, step: given.step ?? '', entry: structuredClone(entry), left: 0, world: { travelers: [who], things } };
    const answered = (rule as (c: unknown) => unknown)(c);
    dropped(answered);
    return listed(answered);
  } catch {
    return undefined;
  }
}
