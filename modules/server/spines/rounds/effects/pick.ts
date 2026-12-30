import type { EffectType } from '../../../dispatch/apply';
import type { Flow } from '../flow';

/**
 * `pick`: a traveler picks a card of the running poll. Only they are told, and whether it was right where the poll
 * has a right card; a right pick finishes them for the step.
 * - failed: the card is no card of this poll, or is out (`no-such-card`); they have finished the step (`finished`);
 *   they picked this card already (`same-card`); a pick costs nothing here and they have picked (`picked`); the card
 *   shows their own answer, where nobody may pick their own (`own-answer`).
 * - applied: otherwise (`picked`).
 */
const pick: EffectType = ({ who, card, right, again, notOwn }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const id = String(who);
  const thing = typeof card === 'string' && flow.cards.includes(card) ? on.held.things.get(card) : undefined;
  const told = { who: id, card: String(card ?? '') };
  const failed = (reason: string) => ({ outcome: 'failed' as const, reason, data: told });
  if (thing === undefined) return failed('no-such-card');
  if (flow.done.includes(id)) return failed('finished');
  const picked = flow.picks[id] ?? [];
  if (picked.includes(thing.id)) return failed('same-card');
  if (again !== true && picked.length > 0) return failed('picked');
  if (notOwn === true && flow.answers.some((answer) => answer.card === thing.id && answer.who === id)) return failed('own-answer');
  flow.picks[id] = [...picked, thing.id];
  if (right === true) flow.done.push(id);
  return { outcome: 'applied', reason: 'picked', data: { ...told, name: thing.name, ...(typeof right === 'boolean' ? { right } : {}) }, only: id };
};

export default pick;
