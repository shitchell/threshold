import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';
import { filled } from '../fill';

/**
 * `cue`: something plays — a stock cue, or the Game's own from `cues` under that name. Presentation only: it changes
 * nothing. In text it is the cue's `text`, with `{who}` and `{target}` filled, and silence where it has none.
 * - not applicable: the thing it plays at is not in this Room (`no-such-thing`).
 * - failed: what is cued is no name (`not-a-name`).
 * - applied: otherwise (`played`).
 */
const cue: EffectType = ({ name, at }, on) => {
  if (typeof name !== 'string' || name === '') return { outcome: 'failed', reason: 'not-a-name', data: {} };
  const where = on.thing(at);
  if (at !== undefined && where === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { name, at: called(at) } };
  const own = Object.hasOwn(on.cues, name) ? (on.cues[name] as { text?: unknown } | string) : undefined;
  const text = typeof own === 'object' ? own.text : undefined;
  return { outcome: 'applied', reason: 'played', data: { name, ...(where === undefined ? {} : { at: where.name }), ...(typeof text === 'string' ? { text: filled(text, on.names) } : {}) } };
};

export default cue;
