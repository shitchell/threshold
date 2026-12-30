import type { EffectType } from '../../../dispatch/apply';
import type { Flow } from '../flow';

/**
 * `answer`: a traveler's answer to an `ask` step of the round is sealed. Only they are told.
 * - failed: it holds no words (`empty`); they have answered that step this round (`answered`).
 * - applied: otherwise (`sealed`).
 */
const answer: EffectType = ({ who, text, step }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const id = String(who);
  const asked = String(step ?? '');
  const written = typeof text === 'string' ? text.trim() : '';
  if (written === '') return { outcome: 'failed', reason: 'empty', data: { who: id } };
  if (flow.answers.some((each) => each.who === id && each.step === asked)) return { outcome: 'failed', reason: 'answered', data: { who: id } };
  flow.answers.push({ who: id, text: written, step: asked });
  return { outcome: 'applied', reason: 'sealed', data: { who: id, text: written }, only: id };
};

export default answer;
