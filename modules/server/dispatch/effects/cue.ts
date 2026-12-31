import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';
import { filled } from '../fill';

/**
 * `cue`: something plays — the Game's own from `cues` under that name, or the library's stock cue: of that name, or
 * of the name the Game's `cues` gives it. Presentation only: it changes nothing. In text it is the cue's `text`, with
 * `{who}`, `{target}` and `{item}` filled, and silence where it has none.
 * - not applicable: the thing it plays at is not in this Room (`no-such-thing`).
 * - failed: what is cued is no name (`not-a-name`).
 * - applied: otherwise (`played`).
 */
const cue: EffectType = ({ name, at }, on) => {
  if (typeof name !== 'string' || name === '') return { outcome: 'failed', reason: 'not-a-name', data: {} };
  const where = on.thing(at);
  if (at !== undefined && where === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { name, at: called(at) } };
  const own = Object.hasOwn(on.cues, name) ? (on.cues[name] as { text?: unknown } | string) : undefined;
  const text = typeof own === 'object' ? own.text : on.library.cues.get(own ?? name)?.text;
  return { outcome: 'applied', reason: 'played', data: { name, ...(where === undefined ? {} : { at: where.name }), ...(typeof text === 'string' ? { text: filled(text, on.names) } : {}) } };
};

export default cue;
