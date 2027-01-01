import { meanings, stakes } from '../../shared/words/reply/card';
import { moments, type Moment } from '../spines/answers';
import { healthOf } from './door';
import type { Answer, Loaded, Reason } from './judge';

/** Step 8 of the loader: the table it prints for a Game, the same whether the Game loaded or was refused. */

const said = ({ message, hint }: Reason): string => `${message} — ${hint}`;

const spaced = (word: string): string => word.replaceAll('-', ' ');

/** A test on a metric, in words. */
function tested(test: { metric: string; atMost?: number; atLeast?: number; is?: boolean }): string {
  const bounds = [test.atLeast !== undefined && `at least ${test.atLeast}`, test.atMost !== undefined && `at most ${test.atMost}`, test.is !== undefined && `is ${test.is}`];
  return [test.metric, ...bounds.filter((bound) => bound !== false)].join(' ');
}

/** One answer in words: a word of `core` or of a spine, or what `core` wrote in its place. */
export function worded(moment: Moment, answer: unknown): string {
  if (typeof answer === 'string') return spaced(answer);
  if (typeof answer === 'function') return 'by a function';
  const written = answer as Record<string, unknown>;
  if (moment === 'acquire') return `inventory, limit ${String(written.limit)}`;
  if (moment === 'vitality') return [written.ceiling === undefined ? 'health' : `ceiling ${String(written.ceiling)}`, ...(written.mode === undefined ? [] : [String(written.mode)])].join(' ');
  const when = written.when as { everyone?: Parameters<typeof tested>[0]; anyone?: Parameters<typeof tested>[0]; everyoneAt?: string };
  if (when.everyoneAt !== undefined) return `when everyone is at ${when.everyoneAt}`;
  return when.everyone === undefined ? `when anyone's ${tested(when.anyone ?? { metric: '' })}` : `when everyone's ${tested(when.everyone)}`;
}

/** Where the six came from: `all six from rounds`, or each group by name with the largest as `the rest`, `core` first. */
function sources(answers: Record<Moment, Answer>): string {
  const groups = new Map<string, Moment[]>();
  for (const moment of moments) groups.set(answers[moment].from, [...(groups.get(answers[moment].from) ?? []), moment]);
  const [first, ...others] = [...groups].sort(([a, mine], [b, theirs]) => Number(b === 'core') - Number(a === 'core') || mine.length - theirs.length);
  if (first === undefined) return '';
  if (others.length === 0) return `all six from ${first[0]}`;
  const rest = others.at(-1);
  return [first, ...others.slice(0, -1)].map(([from, held]) => `${held.join(', ')} from ${from}`).concat(`the rest from ${rest?.[0]}`).join(' · ');
}

/** The metrics of a Game in one line: each it declares, by the name the registry knows it by, with its kind, its start and what renews it; then the built-in ones its Rooms have. */
function metrics(loaded: Loaded): string {
  const own = Object.entries(loaded.def?.metrics ?? {}).map(([name, { kind, opts }]) => `${opts.scope === 'shared' ? name : `${loaded.id}:${name}`} ${kind}${opts.start === undefined ? '' : ` ${String(opts.start)}`}${opts.renew === undefined ? '' : `/${opts.renew}`}`);
  return [...own, 'score', ...(healthOf(loaded.answers?.vitality.answer, loaded.keep) === undefined ? [] : ['health'])].join(' · ');
}

/** The six answers in words, in the contract's order. */
const six = (answers: Record<Moment, Answer>): string => moments.map((moment) => `${moment} ${worded(moment, answers[moment].answer)}`).join(' · ');

/** A Game's first line: its id, the verdict, and either its spine, seats and Room, or the first reason it is refused. */
export function head(loaded: Loaded): string {
  if (!loaded.accepted) return `${loaded.id} · REFUSED ${loaded.code} · ${loaded.reasons[0] === undefined ? '' : said(loaded.reasons[0])}`;
  const [min, max] = loaded.players ?? [];
  return [
    loaded.id,
    'ACCEPTED',
    `spine ${loaded.spine}`,
    `players ${min === max ? min : `${min}–${max}`}`,
    `Room kept ${spaced(loaded.keep ?? '')}`,
  ].join(' · ');
}

/** The one line a Game gets where several are checked at once: its first line, and how much more there is to read. */
export function brief(loaded: Loaded): string {
  const more = loaded.accepted ? loaded.warnings.length : loaded.reasons.length - 1;
  const of = loaded.accepted ? 'warning' : 'more reason';
  return more === 0 ? head(loaded) : `${head(loaded)} · ${loaded.accepted ? '' : '+'}${more} ${of}${more === 1 ? '' : 's'}`;
}

/**
 * The one line a Game gets where the fixtures are listed: its id, its six answers, and what a Room of it lays — each
 * thing of its world by the id the Game gave it, an item with the id of the item it is, and whether a step of its
 * rounds is a poll, which lays its cards. A Game that is refused gets its first line.
 */
export function listed(loaded: Loaded): string {
  const { answers, def = {} } = loaded;
  if (!loaded.accepted || answers === undefined) return head(loaded);
  const things = Object.entries(def.world?.things ?? {}).map(([id, { item }]) => (item === undefined ? id : `${id} (item ${item})`));
  const polls = Object.values(def.rounds?.steps ?? {}).some((step) => step.kind === 'poll');
  return [loaded.id, six(answers), `lays ${things.length === 0 ? 'nothing' : things.join(', ')}`, `asks ${polls ? '' : 'no '}polls`].join(' · ');
}

/**
 * The whole table: the first line, every further reason, every warning, the six answers and where each came from, the
 * metrics and how many names resolved, and the door card of a Game that loaded: what is at stake, then what each
 * carried item means and the conditions that act.
 */
export function table(loaded: Loaded): string[] {
  const lines = [head(loaded)];
  for (const reason of loaded.reasons.slice(1)) lines.push(`  also ${reason.code} · ${said(reason)}`);
  for (const warning of loaded.warnings) lines.push(`  warning ${warning.code} · ${said(warning)}`);
  const answers = loaded.answers;
  if (answers !== undefined) lines.push(`  ${six(answers)}        (${sources(answers)})`);
  const { names, door } = loaded;
  if (names !== undefined) lines.push(`  metrics ${metrics(loaded)}        names ${names.resolved} resolved, ${names.unresolved} unresolved · ${loaded.warnings.length} warning${loaded.warnings.length === 1 ? '' : 's'}`);
  if (door !== undefined) {
    const [min, max] = loaded.players ?? [];
    lines.push(`  door  ${loaded.def?.name ?? loaded.id}. ${min === max ? min : `${min}–${max}`} players. ${stakes(door)}`, ...meanings(door).map((line) => `        ${line}`));
  }
  return lines;
}
