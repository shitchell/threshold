import type * as contract from 'threshold';
import type { Effect, Metric, MetricOpts, Outcome, Thing } from 'threshold';

type Contract = typeof contract;
type Data = Record<string, unknown>;
type AnyRule = (c: unknown) => unknown[];

// ── Games ──────────────────────────────────────────────────────────────────────────────────

export const game: Contract['game'] = (def) => ({ def });

/** The compiler cannot follow a merge of data: the type of a variant's definition is the contract's word for it. */
export const extend: Contract['extend'] = (base, patch) => ({ def: merge(base.def, patch) as never });

/** A plain object: what a definition is made of besides scalars, lists and functions. */
function isRecord(value: unknown): value is Data {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** A copy that shares no list and no object with what it was made from. Scalars and functions are the same ones. */
function copy(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copy);
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, held]) => [key, copy(held)]));
  return value;
}

/**
 * The base with the patch over it, sharing no list and no object with either.
 * - Objects merge by key: the base's keys keep their order, new keys follow, and a key set to undefined is dropped.
 * - A scalar, a list or a function replaces what the base has.
 * - Where the base has a rule, `{ also: rule }` makes one rule of the two: the base's effects, then the patch's.
 *   Anywhere else `{ also }` is data like any other, because a `Meaning` may itself be written `{ also: rule }`.
 */
function merge(base: unknown, patch: unknown): unknown {
  if (!isRecord(patch)) return copy(patch);
  if (typeof base === 'function' && typeof patch.also === 'function' && Object.keys(patch).length === 1) {
    const first = base as AnyRule;
    const then = patch.also as AnyRule;
    return (c: unknown) => [...first(c), ...then(c)];
  }
  const under = isRecord(base) ? base : {};
  const merged = copy(under) as Data;
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete merged[key];
    else merged[key] = merge(under[key], value);
  }
  return merged;
}

// ── Metrics and state pieces ───────────────────────────────────────────────────────────────

/** A metric as data: its kind, by the names of ARCHITECTURE.md 4.5, and the options that were written. */
function metric<V>(kind: string, opts: MetricOpts<V> = {}): Metric<V> & { readonly kind: string } {
  return { kind, opts: { ...opts } };
}

export const int: Contract['int'] = (o) => metric('count', o);
export const budget: Contract['budget'] = (o) => metric('budget', o);
export const flag: Contract['flag'] = (o) => metric('flag', o);

/**
 * A state piece that v0 does not build: the piece's name and what was asked of it, and none of the piece's
 * functions. That is all the loader needs to refuse the Game by name, and a refused Game never runs a rule.
 */
function unbuilt<Piece>(piece: string, asked: object): Piece {
  return { piece, ...asked } as Piece;
}

export const board: Contract['board'] = (columns, rows, o) => unbuilt('board', { columns, rows, ...o });
export const deck: Contract['deck'] = (o) => unbuilt('deck', { ...o });

// ── Effects ────────────────────────────────────────────────────────────────────────────────

/** A thing as an effect holds it: by its id. A Thing itself is not data, since its opponent leads back to it. */
const id = (thing: Thing | string): string => (typeof thing === 'string' ? thing : thing.id);
const ids = (things: Thing[]): string[] => things.map(id);

/** The fields that were given: an argument left out leaves no key behind. */
function defined(fields: Data): Data {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
}

/** One effect as data: its name, then what it was given, under the names the contract gives its parameters. */
function effect(name: string, given: Data = {}): Effect {
  return { effect: name, ...defined(given) };
}

function outcome({ winner, winners, ranks, because, at }: Outcome): Data {
  return defined({
    winner: winner && id(winner),
    winners: typeof winners === 'string' ? winners : winners && ids(winners),
    ranks: ranks?.map((rank) => (Array.isArray(rank) ? ids(rank) : id(rank))),
    because,
    at: at && ids(at),
  });
}

export const fx: Contract['fx'] = {
  add: (to, metric, by) => effect('add', { to: id(to), metric, by }),
  set: (to, metric, value) => effect('set', { to: id(to), metric, value }),
  hurt: (target, by) => effect('hurt', { target: id(target), by }),
  heal: (target, by) => effect('heal', { target: id(target), by }),
  afflict: (target, condition) => effect('afflict', { target: id(target), condition }),
  eliminate: (target) => effect('eliminate', { target: id(target) }),

  take: (who, thing) => effect('take', { who: id(who), thing: id(thing) }),
  give: (to, item) => effect('give', { to: id(to), item: id(item) }),
  move: (item, from, to) => effect('move', { item: id(item), from: id(from), to: id(to) }),
  drop: (who, item) => effect('drop', { who: id(who), item: item && id(item) }),
  use: (who, item, verb) => effect('use', { who: id(who), item: id(item), verb }),
  place: (thing, at) => effect('place', { thing: id(thing), at: id(at) }),
  remove: (thing) => effect('remove', { thing: id(thing) }),
  strike: (target, by) => effect('strike', { target: id(target), by }),
  mark: (target, visual, tint) => effect('mark', { target: id(target), visual, tint }),

  patch: (change) => effect('patch', { change }),
  resolve: (given) => effect('resolve', { outcome: outcome(given) }),
  raise: (action, about) =>
    effect('raise', {
      action,
      about: about && defined({ who: about.who && id(about.who), target: about.target && id(about.target), amount: about.amount }),
    }),

  say: (text, to) => effect('say', { text, to: to && id(to) }),
  ask: (who, question) => effect('ask', { who: id(who), question }),
  cue: (name, at) => effect('cue', { name, at: at && id(at) }),
  refuse: (message) => effect('refuse', { message }),

  must: (...effects) => effect('must', { effects }),
  attempt: (...effects) => effect('attempt', { effects }),
  once: (...effects) => effect('once', { effects }),
  onceEach: (who, ...effects) => effect('onceEach', { who: id(who), effects }),
};
