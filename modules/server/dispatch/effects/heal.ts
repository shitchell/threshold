import { vital } from '../../metrics/vitality';
import type { EffectType } from '../apply';

/**
 * `heal`: a thing's health goes up by an amount, in this Game's units, and never above full — or to `full`.
 * - not applicable: the thing is not in this Room (`no-such-thing`); it is a traveler where vitality is `na`
 *   (`vitality-na`); it is a thing with no health (`no-health`), or one healed to a full it does not have (`no-full`).
 * - failed: the amount is neither `full` nor a number, or is below zero (`wrong-type`).
 * - applied: otherwise (`written`).
 */
const heal: EffectType = ({ target, by }, on) => vital(on, target, by, true);

export default heal;
