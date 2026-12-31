import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';

/**
 * `mark`: a lasting mark on a thing — state, so that whoever comes later sees it.
 * - not applicable: the thing is not in this Room (`no-such-thing`).
 * - failed: the mark is no name, or its tint no text (`not-a-mark`).
 * - applied: otherwise (`marked`).
 */
const mark: EffectType = ({ target, visual, tint }, on) => {
  const marked = on.thing(target);
  if (marked === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { target: called(target) } };
  if (typeof visual !== 'string' || visual === '' || (tint !== undefined && typeof tint !== 'string')) return { outcome: 'failed', reason: 'not-a-mark', data: { target: marked.name } };
  const made = { visual, ...(tint === undefined ? {} : { tint }) };
  marked.marks = [...(marked.marks ?? []), made];
  return { outcome: 'applied', reason: 'marked', data: { target: marked.name, ...made } };
};

export default mark;
