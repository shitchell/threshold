import type { EffectType } from '../../../dispatch/apply';
import type { Flow } from '../flow';

/**
 * `answer`: a traveler's answer of the round is sealed. Only they are told.
 * - failed: it holds no words (`empty`); they have answered this round (`answered`).
 * - applied: otherwise (`sealed`).
 */
const answer: EffectType = ({ who, text }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const id = String(who);
  const written = typeof text === 'string' ? text.trim() : '';
  if (written === '') return { outcome: 'failed', reason: 'empty', data: { who: id } };
  if (flow.answers.some((each) => each.who === id)) return { outcome: 'failed', reason: 'answered', data: { who: id } };
  flow.answers.push({ who: id, text: written });
  return { outcome: 'applied', reason: 'sealed', data: { who: id, text: written }, only: id };
};

export default answer;
