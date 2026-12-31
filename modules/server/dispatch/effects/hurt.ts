import { vital } from '../../metrics/vitality';
import type { EffectType } from '../apply';

/**
 * `hurt`: a thing's health goes down by an amount, in this Game's units, and never below none; health at most zero
 * raises `eliminate` about it.
 * - not applicable: the thing is not in this Room (`no-such-thing`); it is a traveler where vitality is `na`
 *   (`vitality-na`); it is a thing with no health (`no-health`).
 * - failed: the amount is no number, or is below zero (`wrong-type`).
 * - applied: otherwise (`written`).
 */
const hurt: EffectType = ({ target, by }, on) => vital(on, target, by, false);

export default hurt;
