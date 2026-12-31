import type { EffectType } from '../../../dispatch/apply';
import { renew } from '../../../metrics';
import type { Flow } from '../flow';

/**
 * `round`: a new round begins — each metric that renews with the round is back at its start, the marks, the cards
 * and the answers of the round before are gone, with what was known of a card a blow broke, whoever was held out is back, and the round counter is raised. No step runs yet.
 * - applied: always (`raised`).
 */
const round: EffectType = ({ round: raised, of }, on) => {
  const flow = on.held.flow.rounds as Flow;
  renew(on.sheet, on.held);
  for (const card of flow.cards) {
    on.held.things.delete(card);
    on.held.broken.delete(card);
  }
  for (const row of on.held.things.values()) delete row.marks;
  const { right: _right, table: _table, clock: _clock, poll: _poll, ...kept } = flow;
  on.held.flow.rounds = { ...kept, round: Number(raised), at: -1, cards: [], picks: {}, weights: {}, weighed: {}, done: [], out: [], looking: [], before: {}, answers: [], shown: 0 } satisfies Flow;
  return { outcome: 'applied', reason: 'raised', data: { round: Number(raised) + 1, of: Number(of) } };
};

export default round;
