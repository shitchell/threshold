import type { Recorded } from '../../dispatch';
import type { Question } from '..';

/**
 * What each unit of a log is known by: `r12` for the unit that left the Room at its twelfth committed unit. A unit
 * that left the rev where the unit before it had left it — it was refused, and nothing of it was kept — is told apart
 * by its place after that one: `r12~1`, `r12~2`.
 */
function unitIds(revs: number[]): string[] {
  let same = 0;
  return revs.map((rev, at) => {
    same = at > 0 && revs[at - 1] === rev ? same + 1 : 0;
    return same === 0 ? `r${rev}` : `r${rev}~${same}`;
  });
}

/** One effect of a unit, as a line of the log: `r12.2`, or `r12.2.1` for the first effect of the group that `r12.2` holds. */
interface Line {
  id: string;
  /** How deep it stands: 1 in the unit's own list, 2 in a group there, and so on. */
  depth: number;
  effect: string;
  /** How it ended; `undone` where it applied and was undone with its follow-on, which failed. */
  outcome: Recorded['outcome'] | 'undone';
  reason: string;
  rule: string;
  data: Record<string, unknown>;
  only?: string;
}

/** The effects of a list as lines, each group's own under it. With `failed`, only those that did not apply, and the groups that hold one. */
function lines(records: Recorded[], under: string, depth: number, failed: boolean): Line[] {
  return records.flatMap(({ effect, outcome, reason, rule, data, only, undone, group = [] }, at) => {
    const id = `${under}.${at + 1}`;
    const inner = lines(group, id, depth + 1, failed);
    if (failed && outcome === 'applied' && inner.length === 0) return [];
    return [{ id, depth, effect, outcome: undone ? 'undone' : outcome, reason, rule, data, ...(only === undefined ? {} : { only }) }, ...inner];
  });
}

/** How many units of a log, and how many diagnostics, are answered where the question does not say. */
export const LAST = 10;

/**
 * `log`: the units a live Room ran, the latest last, as the dispatcher kept them. With `failed`, only the units that
 * were refused or hold an effect that did not apply; then the last of them, as many as `last` says. Where it does not
 * say, the last ten, and `before` counts those left out.
 */
const log: Question = ({ code = '', last, failed = false }, { rooms }) => {
  const room = rooms.byCode(code);
  if (room === undefined) return { refusal: { kind: 'no-such-room', word: code, known: rooms.all().map((each) => `${each.code} ${each.game.id}`) } };

  const ids = unitIds(room.log.map(({ rev }) => rev));
  const units = room.log
    .map(({ who, action, accepted, refusal, records }, at) => ({ id: ids[at] ?? '', who, action, accepted, ...(refusal === undefined ? {} : { refusal }), effects: lines(records, ids[at] ?? '', 1, failed) }))
    .filter((unit) => !failed || !unit.accepted || unit.effects.length > 0);
  const shown = units.slice(Math.max(0, units.length - (last ?? LAST)));
  return { data: { code: room.code, game: room.game.id, failed, before: last === undefined ? units.length - shown.length : 0, units: shown } };
};

export default log;
