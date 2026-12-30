import type { EffectType } from '../../../dispatch/apply';
import { cardId, type Flow, type Table } from '../flow';

type Card = { id: string; name: string; by?: string };

/**
 * `step`: a step of the round begins, or after the last round none does. A poll lays out its cards as things of the
 * Room, each under the id of its letter and made of the poll's material, and where they are the round's answers, each answer keeps its card; a reveal
 * takes the table it shows, and how many of the answers it shows as it begins. A step with a clock says so as data: the
 * Room starts the clock once this unit is kept, so a unit that is undone leaves the clocks as they ran.
 * - applied: always (`began`; after the last round `ended`).
 */
const step: EffectType = ({ at, step: id, kind, cards, of, right, table, shown, lasts, late, time, before }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const { clock: _clock, ...kept } = flow;
  const next: Flow = { ...kept, at: Number(at), done: [], looking: [], shown: Number(shown ?? 0) };
  if (kind === 'poll') {
    for (const card of flow.cards) on.held.things.delete(cardId(card));
    const laid = cards as Card[];
    for (const card of laid) on.held.things.set(cardId(card.id), { id: cardId(card.id), kind: 'card', name: card.name, values: {}, ...(typeof of === 'string' ? { of } : {}) });
    next.cards = laid.map((card) => card.id);
    if (laid.some((card) => card.by !== undefined)) next.answers = laid.flatMap((card) => (card.by === undefined ? [] : [{ who: card.by, text: card.name, card: card.id }]));
    next.picks = {};
    next.before = before as Record<string, number>;
    delete next.right;
    if (typeof right === 'string') next.right = right;
  }
  if (kind === 'reveal') next.table = table as Table;
  if (typeof lasts === 'number') {
    next.clocks = flow.clocks + 1;
    next.clock = { n: next.clocks, ms: lasts, late: Number(late ?? 0), at: Number(time) };
  }
  on.held.flow.rounds = next;
  return { outcome: 'applied', reason: id === '' ? 'ended' : 'began', data: { step: String(id), kind: String(kind ?? ''), round: flow.round + 1 } };
};

export default step;
