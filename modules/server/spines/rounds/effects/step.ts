import type { EffectType } from '../../../dispatch/apply';
import type { Flow, Table } from '../flow';

type Card = { id: string; name: string; by?: string };

/**
 * `step`: a step of the round begins, or after the last round none does. A poll lays out its cards as things of the
 * Room, each under the id of its letter and made of the poll's material, and those of the poll before are gone, with what was known of any a blow broke; where they are the answers of an `ask` step,
 * `from` is that step's id and each of its answers keeps its card, and no other answer of the round has one; no pick
 * of the poll has a weight yet. A reveal takes the table it shows, and how many of the answers it shows as it begins. A step with a clock says so as data: the
 * Room starts the clock once this unit is kept, so a unit that is undone leaves the clocks as they ran.
 * - applied: always (`began`; after the last round `ended`).
 */
const step: EffectType = ({ at, step: id, kind, cards, from, of, right, table, shown, lasts, late, time, before }, on) => {
  const flow = on.held.flow.rounds as Flow;
  const { clock: _clock, poll: _poll, ...kept } = flow;
  const next: Flow = { ...kept, at: Number(at), done: [], looking: [], shown: Number(shown ?? 0) };
  if (kind === 'poll') {
    for (const card of flow.cards) {
      on.held.things.delete(card);
      on.held.broken.delete(card);
    }
    const laid = cards as Card[];
    for (const card of laid) on.held.things.set(card.id, { id: card.id, kind: 'card', name: card.name, values: {}, ...(typeof of === 'string' ? { of } : {}) });
    next.cards = laid.map((card) => card.id);
    const polled = String(from ?? '');
    const others = flow.answers.flatMap(({ card: _card, ...answer }) => (answer.step === polled && laid.some((card) => card.by === answer.who) ? [] : [answer]));
    next.answers = [...laid.flatMap((card) => (card.by === undefined ? [] : [{ who: card.by, text: card.name, step: polled, card: card.id }])), ...others];
    next.poll = String(id);
    next.picks = {};
    next.weights = {};
    next.weighed = {};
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
