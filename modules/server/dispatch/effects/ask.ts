import { called } from '../../../shared/ids';
import type { EffectType, Ground } from '../apply';
import { filled } from '../fill';
import type { Asked } from '../table';

/** A question as the Room can keep it: lines, with the names filled, and a list of effects that can be copied. */
function kept(question: unknown, names: Ground['names']): Asked | undefined {
  const { say, yes } = (typeof question === 'object' && question !== null ? question : {}) as { say?: unknown; yes?: unknown };
  if (!Array.isArray(say) || !Array.isArray(yes)) return undefined;
  if (!say.every((line): line is string => typeof line === 'string')) return undefined;
  try {
    return { say: say.map((line) => filled(line, names)), yes: structuredClone(yes) as unknown[] };
  } catch {
    return undefined;
  }
}

/**
 * `ask`: a yes-or-no question put to one traveler, open until they answer; `yes` applies its effects, `no` nothing.
 * - not applicable: the one asked is not in this Room (`no-such-thing`), or is no traveler (`not-a-traveler`).
 * - failed: the question is not lines and a list of effects that can be kept (`not-a-question`); they have a question open already (`already-asked`).
 * - applied: otherwise (`asked`).
 */
const ask: EffectType = ({ who, question }, on) => {
  const asked = on.thing(who);
  if (asked === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { who: called(who) } };
  if (asked.kind !== 'traveler') return { outcome: 'not-applicable', reason: 'not-a-traveler', data: { who: asked.name } };
  const open = kept(question, on.names);
  if (open === undefined) return { outcome: 'failed', reason: 'not-a-question', data: { who: asked.name } };
  if (on.held.asked.has(asked.name)) return { outcome: 'failed', reason: 'already-asked', data: { who: asked.name } };
  on.held.asked.set(asked.name, open);
  return { outcome: 'applied', reason: 'asked', data: { who: asked.name, say: open.say }, only: asked.name };
};

export default ask;
