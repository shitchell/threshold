import type { EffectType } from '../apply';

type Tree = Record<string, unknown>;

/** The type of a value, as a patch is checked: `object` is a plain object alone, and a list, a set, bytes and null are each a type of their own. */
const typeOf = (value: unknown): string => Object.prototype.toString.call(value).slice('[object '.length, -1).toLowerCase();

/** Whether a value is merged key by key: a plain object. Anything else is one value, and replaces. */
const isTree = (value: unknown): value is Tree => typeOf(value) === 'object';

/**
 * Why this change cannot be made to state that was declared so, or nothing. An object that is empty in the declared
 * state is an open map: any key may be put in it and taken out of it. A key declared as null takes any value.
 */
function fault(change: Tree, declared: unknown, path: string[]): { reason: string; data: Tree } | undefined {
  if (isTree(declared) && Object.keys(declared).length === 0) return undefined;
  for (const [name, value] of Object.entries(change)) {
    const key = [...path, name].join('.');
    if (!isTree(declared) || !Object.hasOwn(declared, name)) return { reason: 'unknown-key', data: { key } };
    const [expected, got] = [typeOf(declared[name]), typeOf(value)];
    if (expected === 'null') continue;
    if (expected !== got) return { reason: 'wrong-type', data: { key, expected, got } };
    const within = isTree(value) ? fault(value, declared[name], [...path, name]) : undefined;
    if (within !== undefined) return within;
  }
  return undefined;
}

/** The state with the change merged in: plain objects by key; anything else — a scalar, a list, a set — replaces; undefined deletes the key. */
function merged(state: unknown, change: Tree): Tree {
  const next: Tree = isTree(state) ? { ...state } : {};
  for (const [name, value] of Object.entries(change)) {
    if (value === undefined) delete next[name];
    else next[name] = isTree(value) ? merged(next[name], value) : value;
  }
  return next;
}

/**
 * `patch`: a change merged into the Room's state, checked against the state the Game declared.
 * - failed: the change is no object (`not-an-object`); it names a key the declared state does not have
 *   (`unknown-key`); a value is of another type than the declared one, or would delete a declared key (`wrong-type`);
 *   a value cannot be copied, as all state must (`cannot-copy`).
 * - applied: otherwise (`merged`).
 */
const patch: EffectType = ({ change }, on) => {
  if (!isTree(change)) return { outcome: 'failed', reason: 'not-an-object', data: {} };
  const wrong = fault(change, on.declared, []);
  if (wrong !== undefined) return { outcome: 'failed', ...wrong };
  try {
    on.held.state = structuredClone(merged(on.held.state, change));
  } catch {
    return { outcome: 'failed', reason: 'cannot-copy', data: {} };
  }
  return { outcome: 'applied', reason: 'merged', data: { keys: Object.keys(change) } };
};

export default patch;
