import { travelerOf } from '../../../shared/ids';
import { outcome, type Outcome } from '../../../shared/view/blocks/result';
import type { EffectType } from '../apply';

/** An outcome as the Room keeps it: who won and how all rank, each traveler by their name, as a result is shown and the store keeps it. */
function named({ winner, winners, ranks, ...rest }: Outcome): Outcome {
  const name = (id: string): string => travelerOf(id) ?? id;
  return {
    ...rest,
    ...(winner === undefined ? {} : { winner: name(winner) }),
    ...(winners === undefined ? {} : { winners: typeof winners === 'string' ? winners : winners.map(name) }),
    ...(ranks === undefined ? {} : { ranks: ranks.map((rank) => (typeof rank === 'string' ? name(rank) : rank.map(name))) }),
  };
}

/**
 * `resolve`: the Room ends, with this outcome: a rule names who won by their things, and the Room keeps their names.
 * - not applicable: the Room has ended already (`already-resolved`).
 * - failed: what it is given is no outcome (`not-an-outcome`).
 * - applied: otherwise (`resolved`).
 */
const resolve: EffectType = ({ outcome: given }, on) => {
  const read = outcome.safeParse(given);
  if (!read.success) return { outcome: 'failed', reason: 'not-an-outcome', data: {} };
  if (on.held.outcome !== undefined) return { outcome: 'not-applicable', reason: 'already-resolved', data: {} };
  on.held.outcome = named(read.data);
  return { outcome: 'applied', reason: 'resolved', data: { ...on.held.outcome } };
};

export default resolve;
