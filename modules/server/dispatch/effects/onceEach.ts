import { called } from '../../../shared/ids';
import type { EffectType } from '../apply';
import { grouped } from '../records';

/**
 * `onceEach`: a group that applies the first time its rule reaches it for one traveler in the Room. It is the same
 * group by its rule and by what it holds.
 * - not applicable: that traveler is not in this Room (`no-such-thing`); its rule has reached it for them before (`already-applied`).
 * - failed: an effect of the group failed (`group-failed`); the batch is undone, and it is not spent.
 * - applied: otherwise (`group-applied`), and it is spent for them.
 */
const onceEach: EffectType = ({ who, effects }, on) => {
  const thing = on.thing(who);
  if (thing === undefined) return { outcome: 'not-applicable', reason: 'no-such-thing', data: { who: called(who) } };
  const mark = `${on.mark(effects, thing.id)}@${thing.id}`;
  if (on.held.once.has(mark)) return { outcome: 'not-applicable', reason: 'already-applied', data: { who: thing.name } };
  on.held.once.add(mark);
  return grouped(on.group(effects));
};

export default onceEach;
