import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { report, subject, tested, verdict, whole, type Result } from './gate/checks';
import { frictionBlock } from './gate/friction';
import { begin, load, newest, wait } from './gate/report';
import { schedule, type Ended, type Member } from './gate/schedule';
import { at, listed, noVitest, ownHome, read, tests, vitest } from './gate/tree';

/**
 * `gate`: every mechanical check in one call. One line per member, then the aggregate.
 * It exits 0 when all passed, 1 when something failed, 2 on a misuse, 3 when something was skipped and nothing failed.
 * The members that read nothing of one another run side by side, and each one's line is written as an error, after
 * `ended: `, when it ends; `--serial` runs them one after another, and is the reference where the two differ on one tree.
 * A member that has not ended within its bound — `GATE_BOUND` seconds, 900 where it is not set — is ended with every
 * process it started, and has failed: `did not end within <n> s`.
 * `gate member` is one member alone, and `gate test` is beside the members: what is red in the test files it is given,
 * for a worker who is building. Those two, `gate chunk` and `gate phase` first print
 * `report: <path> · pid <n> · load <the minute's average>`: the file holds every line they write, as it is written,
 * a line for each member or test file as it starts, and last `exit <n>`. `gate wait` waits for the run a report
 * names. `gate friction` files the FRICTION block of a reply; with `--check` it only says what it would file.
 */

const USAGE = "usage: gate chunk <id> [--accept] [--serial] · gate phase <phase> [--cold <home>] [--serial] · gate member <member id> [<chunk id or phase>] · gate wait [<report>] (exit 4: still running) · gate friction <phase> [--check] · gate test <file or folder…> [-t '<part of a test name>'] · chunk, phase, member and test print report: <path> first, and gate wait <path> reads it: what has ended, what still runs · GATE_BOUND=<the seconds a member may take: 900> · GATE_WAIT=<the seconds a wait may take: 150 at most>";

/** The seconds a member is given to end in: what `GATE_BOUND` holds, or 900. Nothing, where that is no number of seconds a timer takes. */
function boundOf(): number | undefined {
  const seconds = Number(process.env.GATE_BOUND ?? 900);
  return seconds > 0 && seconds * 1000 < 2 ** 31 ? seconds : undefined;
}

const aChunk = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
const aPhase = /^M\d+-P\d+$/;

/** The members `gate chunk` runs. */
const ofChunk = ['C1', 'C2', 'C3', 'C4', 'C5'];
/** The members `gate phase` runs after P1, which is C1–C4 over the whole tree; P4 is with them when a cold player's home is given. */
const ofPhase = ['P2', 'P3'];

/**
 * A member is one file, `gate/members/<id>.ts`: its default export looks at the tree and gives the member's result,
 * and its `after` names the members whose output it reads.
 */
interface MemberFile {
  default: (ask: Ask) => Result | Promise<Result>;
  after?: string[];
}

interface Ask {
  /** The chunk or the phase that was named: empty, where `gate member` was given none. */
  id: string;
  /** The home folder of the cold player, when one was given. */
  cold?: string;
  /** Set by `gate member`: no other member runs, so none shares what this one runs. */
  alone?: true;
}

/**
 * A member for the schedule: what runs its file — or, where it has no subject or no file, the result it has without
 * running. P2 has no file: it is the lists of the phase, read after P1, which holds the run they read.
 */
async function member(id: string, ask: Ask, subjects: Record<string, boolean>): Promise<Member> {
  if (id === 'P2') return { id, after: ['P1'], run: () => acceptance(ask.id, ask.alone) };
  const file = new URL(`./gate/members/${id}.ts`, import.meta.url);
  const standing = subject(id, subjects, existsSync(file));
  if (standing === 'none') return { id, run: { state: 'skipped-no-subject', detail: id === 'P4' ? 'its checker is not built' : 'switched off in tools/gate.subjects.json', failures: [] } };
  if (standing === 'unbuilt') return { id, run: { state: 'fail', detail: `switched on, and tools/gate/members/${id}.ts does not exist`, failures: [] } };
  const { default: run, after } = (await import(file.href)) as MemberFile;
  return { id, after, run: () => run(ask) };
}

/**
 * P2: the phase's list and, in the last phase of its milestone, the milestone's list too. It reads the report of C2's
 * run, which P1 holds — or, asked for alone, of the run it makes.
 */
function acceptance(phase: string, alone?: true): Promise<Result> {
  const [milestone = '', number = ''] = phase.split('-P');
  const lists = existsSync(at('tests/acceptance')) ? readdirSync(at('tests/acceptance')) : [];
  const phases = lists.flatMap((file) => new RegExp(`^${milestone}-P(\\d+)\\.list$`).exec(file)?.[1] ?? []);
  const last = Math.max(...phases.map(Number)) === Number(number);
  return listed([`${phase}.list`, ...(last ? [`${milestone}.list`] : [])], alone);
}

/** Raises the count C2 holds a later run to. It never lowers it, and a failed gate raises nothing. */
async function accept(failed: boolean): Promise<string> {
  const file = at('.ai/gate-baseline.json');
  const baseline = JSON.parse(readFileSync(file, 'utf8')) as { C2: { run: number } };
  const ran = ((await tests())?.tests ?? []).filter((test) => test.status !== 'skipped').length;
  if (failed) return `baseline stays ${baseline.C2.run}: the gate failed`;
  if (ran <= baseline.C2.run) return `baseline stays ${baseline.C2.run}`;
  writeFileSync(file, `${JSON.stringify({ ...baseline, C2: { run: ran } }, null, 2)}\n`);
  return `baseline ${baseline.C2.run} → ${ran} · commit .ai/gate-baseline.json`;
}

/**
 * C6: checks the FRICTION block that ends what was piped in, and appends it, unedited, to the phase's file. Asked only
 * to check, it refuses what the filing refuses, says what the filing would file, and writes nothing.
 */
function friction(phase: string, check: boolean): number {
  const found = frictionBlock(readFileSync(0, 'utf8'));
  if ('refused' in found) {
    console.log(found.refused);
    return 1;
  }
  if (!check) {
    mkdirSync(at('.ai/friction'), { recursive: true });
    appendFileSync(at(`.ai/friction/${phase}.md`), `${found.block}\n\n`);
  }
  console.log(`${check ? 'would file' : 'filed'} ${found.id} in .ai/friction/${phase}.md · ${found.lines} lines · ${found.cannot} cannot`);
  return 0;
}

/** What a run is told as a member, or a test file, starts: its line in the report, which is never printed. */
const starting = (filed: (line: string) => string) => (id: string): void => void filed(`started: ${id}`);

/**
 * `gate test`: one Vitest run over the test files and folders that were named — only the tests whose name holds the
 * text after `-t`, when it is given. It is a report: no member reads it, and it writes nothing in the tree.
 */
function test(words: string[], reports: string): number {
  const flag = words.indexOf('-t');
  const named = flag === -1 ? undefined : words[flag + 1];
  const files = flag === -1 ? words : [...words.slice(0, flag), ...words.slice(flag + 2)];
  if (files.length === 0 || (flag !== -1 && named === undefined) || files.some((file) => file === '' || file.startsWith('-'))) {
    console.error(USAGE);
    return 2;
  }
  const filed = begin(reports, 'test');
  files.forEach(starting(filed));
  const started = Date.now();
  const run = vitest(named, files) ?? { tests: [], broken: [noVitest.detail], exit: null, said: new Map<string, string>(), files: 0 };
  const { lines, exit } = tested(run, run.said, (Date.now() - started) / 1000);
  console.log(filed(lines.join('\n')));
  filed(`exit ${exit}`);
  return exit;
}

/** Which of C3, C4 and P3 the tree switches on. Where it has no such file, the one line that says so is written, and nothing is given. */
function subjectsOf(asked: string): Record<string, boolean> | undefined {
  const switches = read('tools/gate.subjects.json');
  if (switches === undefined) console.error(`usage: gate ${asked} · no tools/gate.subjects.json in ${at()}`);
  return switches === undefined ? undefined : (JSON.parse(switches) as Record<string, boolean>);
}

/**
 * `gate member`: one member, run as `gate chunk` or `gate phase` runs it, and nothing printed under the line of its
 * report but its line and, where it failed, the failures under it. It exits with the member's state: 0 for pass, 1 for fail, 3 for skipped.
 * It is a report and never the gate: it takes no flag, raises no baseline and writes nothing in the tree, and no
 * Check line and no line of an acceptance list is met by it. C5 reads the list of a chunk and P2 the lists of a
 * phase, so each needs one named; P1 is C1–C4 and is asked for as those, and P4 runs only under `gate phase --cold`.
 * Two things differ from the gate, which shares one run of every test among its members: C5 and P2 run only the
 * test files their lists name, and say how many; and C2 prints every failure, where the gate prints three.
 */
async function alone(words: string[], reports: string): Promise<number> {
  const [id = '', named, ...more] = words;
  const shape = ofChunk.includes(id) ? aChunk : ofPhase.includes(id) ? aPhase : undefined;
  const reads = id === 'C5' || id === 'P2';
  const bound = boundOf();
  if (shape === undefined || bound === undefined || more.length > 0 || (named === undefined ? reads : !shape.test(named))) {
    console.error(USAGE);
    return 2;
  }
  const subjects = subjectsOf(`member ${id}`);
  if (subjects === undefined) return 2;
  const filed = begin(reports, ['member', id, ...(named === undefined ? [] : [named])].join('-'));
  const ended = await schedule([await member(id, { id: named ?? '', alone: true }, subjects)], { serial: true, bound, started: starting(filed) });
  for (const { result, seconds } of ended) console.log(filed(report(id, result, seconds).join('\n')));
  const { exit } = verdict(ended.map(({ result }) => result));
  filed(`exit ${exit}`);
  return exit;
}

/**
 * `gate wait`: waits for the run that a report names — the newest report of the caller's home, where none is named — and
 * prints the report's last eight lines once it has ended, exiting as that run did. It waits `GATE_WAIT` seconds: 150
 * at most, and where it is not set, so that it never outlives the call that makes it. Then it prints `still running`,
 * the seconds since the run began, the members that have ended and what still runs, and exits 4. For a run that is
 * gone and left no exit line it prints `ended with no verdict` and exits 1.
 */
async function waited(words: string[], reports: string): Promise<number> {
  const most = Number(process.env.GATE_WAIT ?? 150);
  if (words.length > 1 || !(most > 0 && most <= 150)) {
    console.error(USAGE);
    return 2;
  }
  const path = words[0] ?? newest(reports);
  if (path === undefined || !existsSync(path)) {
    console.error(`usage: gate wait [<report>] · no report ${words[0] === undefined ? `in ${reports}` : `at ${words[0]}`}`);
    return 2;
  }
  const { lines, exit } = await wait(path, most);
  console.log(lines.join('\n'));
  return exit;
}

/** `reports` is the folder that holds the reports of the caller's runs. */
async function main([command, ...words]: string[], reports: string): Promise<number> {
  if (command === 'test') return test(words, reports);
  if (command === 'member') return alone(words, reports);
  if (command === 'wait') return waited(words, reports);
  const [id = '', ...given] = words;
  const serial = given.includes('--serial');
  const flags = given.filter((_, at) => at !== given.indexOf('--serial'));
  const accepting = command === 'chunk' && flags.length === 1 && flags[0] === '--accept';
  const cold = command === 'phase' && flags.length === 2 && flags[0] === '--cold' ? flags[1] : undefined;
  const checking = command === 'friction' && flags.length === 1 && flags[0] === '--check';
  const known = (command === 'chunk' && aChunk.test(id)) || ((command === 'phase' || command === 'friction') && aPhase.test(id));
  if (!known || (flags.length > 0 && !accepting && cold === undefined && !checking) || (serial && command === 'friction')) {
    console.error(USAGE);
    return 2;
  }
  if (command === 'friction') return friction(id, checking);
  const bound = boundOf();
  if (bound === undefined) {
    console.error(USAGE);
    return 2;
  }

  const subjects = subjectsOf(`${command} ${id}`);
  if (subjects === undefined) return 2;
  const filed = begin(reports, `${command}-${id}`);
  const ask: Ask = cold === undefined ? { id } : { id, cold };
  const how = { serial, bound, started: starting(filed), ended: ({ id: each, result, seconds }: Ended) => console.error(filed(`ended: ${report(each, result, seconds)[0]}`)) };
  const members = (ids: string[]): Promise<Member[]> => Promise.all(ids.map((each) => member(each, ask, subjects)));
  const tree = async (): Promise<Result> => whole((await schedule(await members(['C1', 'C2', 'C3', 'C4']), how)).map(({ id: each, result }) => [each, result]));
  const results = await schedule(
    command === 'chunk' ? await members(ofChunk) : [{ id: 'P1', run: tree, composed: true }, ...(await members(cold === undefined ? ofPhase : [...ofPhase, 'P4']))],
    how,
  );

  const { word, exit, failed, skipped } = verdict(results.map(({ result }) => result));
  for (const { id: each, result, seconds } of results) console.log(filed(report(each, result, seconds).join('\n')));
  console.log(filed(`gate ${command} ${id}: ${word} · ${failed} of ${results.length} failed · ${skipped} skipped · ${load()}`));
  if (accepting) console.log(filed(await accept(exit === 1)));
  filed(`exit ${exit}`);
  return exit;
}

/**
 * Where the reports of the caller's runs are: the folder `gate` of the home the caller names — read before the gate
 * names a home of its own — or of the temporary folder, for a caller that names none: nothing is written under the state folder.
 */
const reports = join(process.env.THRESHOLD_HOME ?? tmpdir(), 'gate');
const removeHome = ownHome();
try {
  process.exitCode = await main(process.argv.slice(2), reports);
} finally {
  removeHome();
}
