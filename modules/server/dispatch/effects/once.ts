import type { EffectType } from '../apply';
import { grouped } from '../records';

/**
 * `once`: a group that applies the first time its rule reaches it in the Room, whoever the action is about. It is the
 * same group by its rule and by what it holds.
 * - not applicable: its rule has reached it in this Room before (`already-applied`).
 * - failed: an effect of the group failed (`group-failed`); the batch is undone, and it is not spent.
 * - applied: otherwise (`group-applied`), and it is spent.
 */
const once: EffectType = ({ effects }, on) => {
  const mark = on.mark(effects);
  if (on.held.once.has(mark)) return { outcome: 'not-applicable', reason: 'already-applied', data: {} };
  on.held.once.add(mark);
  return grouped(on.group(effects));
};

export default once;
