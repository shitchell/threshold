import type { Words } from '..';

type Line = { id: string; depth: number; effect: string; outcome: string; reason: string; rule: string; data: Record<string, unknown>; only?: string };
type Unit = { id: string; who: string; action: string; accepted: boolean; refusal?: { kind: string; data?: { reason?: unknown }; words?: string } & Record<string, unknown>; effects: Line[] };
type Told = { code: string; game: string; failed: boolean; before: number; units: Unit[] };

/** One value of an effect's data as a word: an amount under `by` with its sign, a text as it is, and anything with a space in it quoted. */
function word(key: string, value: unknown): string {
  if (key === 'by' && typeof value === 'number') return `${value < 0 ? '' : '+'}${value}`;
  return typeof value === 'string' && !/\s/.test(value) ? value : JSON.stringify(value);
}

/** What an effect was, in a few words: its name, and what it was given, in order. What a value was and became is the Room's to show. */
function what({ effect, data }: Line): string {
  return [effect, ...Object.entries(data).flatMap(([key, value]) => (key === 'from' || key === 'to' ? [] : [word(key, value)]))].join(' ');
}

/** Why a unit was refused: the kind of refusal and what it carries, the reason of the effect that failed, and the Game's own wording where it gave one. Of a unit that ran past its follow-on budget: that all of it was undone, and at what budget. */
function why({ kind, data, words, ...carried }: NonNullable<Unit['refusal']>): string {
  if (kind === 'runaway') return `runaway · the whole unit undone at the budget of ${String(carried.budget)} follow-ons`;
  return [kind, ...Object.values(carried).map(String), ...(data?.reason === undefined ? [] : [String(data.reason)]), ...(words === undefined ? [] : [JSON.stringify(words)])].join(' ');
}

/**
 * The log of a Room: a line for each unit — who, the action, and accepted or refused and why — and under it a line
 * for each effect: what it was, how it ended, the reason, and the rule that returned it. The columns of one reply line up.
 */
const log: Words<Told> = ({ code, game, failed, before, units }) => {
  if (units.length === 0 && before === 0) return [`${code} ${game}: nothing ${failed ? 'was refused, failed or was not applicable' : 'has run'} here`];

  const start = (line: Line) => `${'  '.repeat(line.depth)}${line.id} ${what(line)}`;
  const effects = units.flatMap((unit) => unit.effects);
  const width = Math.max(0, ...effects.map((line) => start(line).length));
  const outcomes = Math.max(0, ...effects.map(({ outcome }) => outcome.length));
  const told = (line: Line) => `${start(line).padEnd(width)}  ${line.outcome.padEnd(outcomes)}  ${line.reason} · ${line.rule}${line.only === undefined ? '' : ` · told to ${line.only} only`}`;

  return [
    ...(before === 0 ? [] : [`… ${before} unit${before === 1 ? '' : 's'} before these, not shown: --last N shows the last N`]),
    ...units.flatMap(({ id, who, action, accepted, refusal, effects: own }) => [`${id} ${who} ${action} → ${accepted ? 'accepted' : `refused${refusal === undefined ? '' : `: ${why(refusal)}`}`}`, ...own.map(told)]),
  ];
};

export default log;
