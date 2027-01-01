import type { Diagnostic } from '../diagnostics';
import { faults } from '../metrics';
import { moments, WRITE_IT, type Moment, type SpineAnswers } from '../spines/answers';
import { door, healthOf, type Door } from './door';
import type { Library } from './library';
import { names } from './names';
import { respawn } from './respawn';
import type { LoaderSettings } from './settings';
import { coreWords, loadable, type Def } from './shape';
import { builtLater, RESPAWN, unbuilt } from './unbuilt';
import { misuses } from './uses';

/** One reason a Game is refused, or one warning it loads with. */
export interface Reason {
  /** The step's code: `bad-shape`, `no-spine`, `core-unwritten`, `contradiction`, `not-built`, `unknown-name`, `metric-misuse`; for a warning, `built-later`, `fallback`, `unused`. */
  code: string;
  message: string;
  /** What to write, or what would have the piece built. */
  hint: string;
}

/** One of the six answers, and who gave it: `core`, or the spine's name. */
export interface Answer {
  answer: unknown;
  from: string;
}

/** A game file as the loader leaves it: a loaded Game, or a refusal with its reasons. */
export interface Loaded {
  /** The Game's id: the name of its folder. */
  id: string;
  accepted: boolean;
  /** The one code a refused Game carries: that of the earliest step that refuses it. */
  code?: string;
  /** Every reason it is refused, in the order of the steps. */
  reasons: Reason[];
  warnings: Reason[];
  /** The definition, once its shape holds. */
  def?: Def;
  /** `rounds`, a world's kind, or the two (`text + rounds`). */
  spine?: string;
  players?: [min: number, max: number];
  keep?: string;
  /** The six answers, when every spine of the Game is built. */
  answers?: Record<Moment, Answer>;
  /** How many of the names it writes resolved, and how many did not: those that refuse it, and those that fall back. */
  names?: { resolved: number; unresolved: number };
  /** The static door card of a Game that loaded: what its door says of it to one who carries nothing. */
  door?: Door;
}

const quoted = (words: readonly string[]): string => words.map((word) => `'${word}'`).join(', ').replace(/, ([^,]*)$/, ' or $1');

/** A spine as a sentence names it. */
const called = (spine: string): string => (spine === 'rounds' ? 'rounds' : `the ${spine} world`);

/** Step 2: the spines a definition names, a world first. */
function spinesOf(def: Def): string[] {
  return [def.world?.kind, def.rounds === undefined ? undefined : 'rounds', def.turns === undefined ? undefined : 'turns'].flatMap((name) => name ?? []);
}

/**
 * Step 3: the six answers and where each came from. `core` where the Game wrote one; else `rounds` for what it
 * answers over a world; else the Game's world, or `rounds` alone.
 */
function answer(def: Def, world: [string, SpineAnswers] | undefined, rounds: SpineAnswers | undefined): Record<Moment, Answer> {
  const [name, alone]: [string, SpineAnswers | undefined] = world ?? ['rounds', rounds];
  const given = (moment: Moment): Answer => {
    const written = def.core?.[moment];
    if (written !== undefined) return { answer: written, from: 'core' };
    const over = world === undefined ? undefined : rounds?.overWorld?.[moment];
    return over === undefined ? { answer: alone?.alone[moment], from: name } : { answer: over, from: 'rounds' };
  };
  const answers = Object.fromEntries(moments.map((moment) => [moment, given(moment)])) as Record<Moment, Answer>;
  const matters = answers.vitality.answer !== 'na' && answers.vitality.answer !== WRITE_IT;
  if (matters) {
    for (const moment of moments) {
      const instead = alone?.withVitality?.[moment];
      if (instead !== undefined && answers[moment].from !== 'core') answers[moment] = { answer: instead, from: name };
    }
  }
  return answers;
}

/**
 * Step 3's refusals: an answer nobody gave, an answer left to the spine where the Realm wants it written, two pieces
 * that contradict. A respawn is dry-run only once `respawn` is built: until then step 4 refuses the Game, and a check
 * that needs a piece that is not built is skipped.
 */
function coreReasons(def: Def, answers: Record<Moment, Answer>, settings: LoaderSettings, keep: string | undefined): Reason[] {
  const reasons: Reason[] = [];
  for (const moment of moments) {
    const { answer: given, from } = answers[moment];
    if (given === WRITE_IT) {
      reasons.push({ code: 'core-unwritten', message: `${moment}: ${called(from)} leaves it to the Game`, hint: `write core.${moment}: ${quoted(coreWords[moment])}` });
    } else if (settings.requireWrittenCore && from !== 'core') {
      const words: readonly string[] = coreWords[moment];
      const write = typeof given === 'string' && words.includes(given) ? `'${given}'` : quoted(words);
      reasons.push({ code: 'core-unwritten', message: `${moment}: left to ${called(from)}, and requireWrittenCore is on`, hint: `write core.${moment}: ${write}` });
    }
  }
  if (answers.eliminate.answer === 'out-until-next-round' && def.rounds === undefined) {
    reasons.push({ code: 'contradiction', message: "eliminate: 'out-until-next-round' needs rounds, and this Game has none", hint: 'add rounds, or write another core.eliminate' });
  }
  const health = healthOf(answers.vitality.answer, keep);
  if (answers.eliminate.answer === 'respawn' && health !== undefined && !unbuilt.some(({ piece }) => piece === RESPAWN)) {
    const leavesZero = respawn(def, health.mode);
    if (leavesZero !== undefined) reasons.push(leavesZero);
  }
  return reasons;
}

/**
 * Steps 1 to 7 of the loader, over what a game file exports: the shape; the spine; the six answers; what is not built;
 * every name, against `library`; each use of a metric against its kind; the static door card of a Game that loads.
 * It runs every step it can and lists every reason. `spines` holds the answers of each spine that is built.
 */
export function judge(id: string, exported: unknown, spines: Record<string, SpineAnswers>, settings: LoaderSettings, library: Library): Loaded {
  const shape = loadable.safeParse(exported);
  if (!shape.success) {
    const hint = 'a game file default-exports what game() or extend() returns';
    const reasons = shape.error.issues.map((issue) => ({ code: 'bad-shape', message: `${issue.path.join('.') || 'the default export'}: ${issue.message}`, hint }));
    return { id, accepted: false, code: 'bad-shape', reasons, warnings: [] };
  }
  const def = (exported as { def: Def }).def;
  const undeclarable = faults(def.metrics);
  if (undeclarable.length > 0) {
    const hint = 'a metric is what int(), budget() or flag() returns, under a name of its own: health and height are built in';
    return { id, accepted: false, code: 'bad-shape', reasons: undeclarable.map((message) => ({ code: 'bad-shape', message, hint })), warnings: [] };
  }
  const reasons: Reason[] = [];

  const named = spinesOf(def);
  if (named.length === 0) reasons.push({ code: 'no-spine', message: 'no spine: the Game has none of world, rounds and turns', hint: 'write at least one' });
  const missing = named.filter((name) => !Object.hasOwn(spines, name));
  const world = def.world === undefined ? undefined : spines[def.world.kind];
  const rounds = def.rounds === undefined ? undefined : spines.rounds;

  const answers = named.length > 0 && missing.length === 0 ? answer(def, def.world && world ? [def.world.kind, world] : undefined, rounds) : undefined;
  const keep = def.room?.keep ?? (world ?? rounds)?.keep;
  if (answers !== undefined) reasons.push(...coreReasons(def, answers, settings, keep));

  const eliminate = answers?.eliminate.answer ?? def.core?.eliminate;
  const absent = unbuilt.filter((piece) => piece.used(def, eliminate));
  reasons.push(...absent.map(({ piece, trigger }) => ({ code: 'not-built', message: `${piece}: not built${trigger.startsWith('milestone') ? ' yet' : ' in v0'}`, hint: `trigger: ${trigger}` })));
  if (absent.length === 0) reasons.push(...missing.map((name) => ({ code: 'not-built', message: `${name}: no spine of that name is built`, hint: 'trigger: none is written down' })));

  const checked = names(def, library, (kind) => Object.hasOwn(spines, kind));
  const fallen = checked.warnings.filter(({ code }) => code === 'fallback');
  reasons.push(...checked.reasons, ...(settings.strictNames ? fallen.map((warning) => ({ ...warning, code: 'unknown-name' })) : []), ...misuses(def));

  const later = builtLater.filter((piece) => piece.used(def, eliminate)).map(({ piece, trigger }) => ({ code: 'built-later', message: `${piece}: not built yet, and every rule holds without it`, hint: `trigger: ${trigger}` }));
  const warnings = [...later, ...checked.warnings.filter((warning) => !settings.strictNames || !fallen.includes(warning))];

  const players = def.players ?? [1, 8];
  const loaded: Loaded = {
    id,
    accepted: reasons.length === 0,
    reasons,
    warnings,
    def,
    players: typeof players === 'number' ? [players, players] : players,
    names: { resolved: checked.resolved, unresolved: checked.unresolved },
  };
  if (reasons[0] !== undefined) loaded.code = reasons[0].code;
  if (named.length > 0) loaded.spine = named.join(' + ');
  if (keep !== undefined) loaded.keep = keep;
  if (answers !== undefined) loaded.answers = answers;
  if (loaded.accepted) loaded.door = door(loaded, library, []);
  return loaded;
}

/** What a loaded or refused Game adds to the list of load diagnostics: an error for each reason, a warning for each warning. */
export function diagnose(loaded: Loaded): Diagnostic[] {
  const entry = (level: Diagnostic['level']) => (reason: Reason): Diagnostic => ({ level, game: loaded.id, ...reason });
  return [...loaded.reasons.map(entry('error')), ...loaded.warnings.map(entry('warning'))];
}
