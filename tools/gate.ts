import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { report, subject, tested, verdict, whole, type Result } from './gate/checks';
import { frictionBlock } from './gate/friction';
import { schedule, type Ended, type Member } from './gate/schedule';
import { at, listed, noVitest, ownHome, read, tests, vitest } from './gate/tree';

/**
 * `gate`: every mechanical check in one call. One line per member, then the aggregate.
 * It exits 0 when all passed, 1 when something failed, 2 on a misuse, 3 when something was skipped and nothing failed.
 * The members that read nothing of one another run side by side, and each one's line is written as an error, after
 * `ended: `, when it ends; `--serial` runs them one after another, and is the reference where the two differ on one tree.
 * `gate test` is beside the members: what is red in the test files it is given, for a worker who is building.
 */

const USAGE = "usage: gate chunk <id> [--accept] [--serial] · gate phase <phase> [--cold <home>] [--serial] · gate friction <phase> · gate test <file or folder…> [-t '<part of a test name>']";

/**
 * A member is one file, `gate/members/<id>.ts`: its default export looks at the tree and gives the member's result,
 * and its `after` names the members whose output it reads.
 */
interface MemberFile {
  default: (ask: Ask) => Result | Promise<Result>;
  after?: string[];
}

interface Ask {
  /** The chunk or the phase that was named. */
  id: string;
  /** The home folder of the cold player, when one was given. */
  cold?: string;
}

/** A member for the schedule: what runs its file — or, where it has no subject or no file, the result it has without running. */
async function member(id: string, ask: Ask, subjects: Record<string, boolean>): Promise<Member> {
  const file = new URL(`./gate/members/${id}.ts`, import.meta.url);
  const standing = subject(id, subjects, existsSync(file));
  if (standing === 'none') return { id, run: { state: 'skipped-no-subject', detail: id === 'P4' ? 'its checker is not built' : 'switched off in tools/gate.subjects.json', failures: [] } };
  if (standing === 'unbuilt') return { id, run: { state: 'fail', detail: `switched on, and tools/gate/members/${id}.ts does not exist`, failures: [] } };
  const { default: run, after } = (await import(file.href)) as MemberFile;
  return { id, after, run: () => run(ask) };
}

/** P2: the phase's list and, in the last phase of its milestone, the milestone's list too. It reads the report of C2's run, which P1 holds. */
async function acceptance(phase: string): Promise<Result> {
  const [milestone = '', number = ''] = phase.split('-P');
  const lists = existsSync(at('tests/acceptance')) ? readdirSync(at('tests/acceptance')) : [];
  const phases = lists.flatMap((file) => new RegExp(`^${milestone}-P(\\d+)\\.list$`).exec(file)?.[1] ?? []);
  const last = Math.max(...phases.map(Number)) === Number(number);
  const proofs = await Promise.all([listed(`${phase}.list`), ...(last ? [listed(`${milestone}.list`)] : [])]);
  return {
    state: proofs.find((each) => each.state !== 'pass')?.state ?? 'pass',
    detail: proofs.map((each) => each.detail).join(' · '),
    failures: proofs.flatMap((each) => each.failures),
  };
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

/** C6: checks the FRICTION block that ends what was piped in, and appends it, unedited, to the phase's file. */
function friction(phase: string): number {
  const found = frictionBlock(readFileSync(0, 'utf8'));
  if ('refused' in found) {
    console.log(found.refused);
    return 1;
  }
  mkdirSync(at('.ai/friction'), { recursive: true });
  appendFileSync(at(`.ai/friction/${phase}.md`), `${found.block}\n\n`);
  console.log(`filed ${found.id} in .ai/friction/${phase}.md · ${found.lines} lines · ${found.cannot} cannot`);
  return 0;
}

/**
 * `gate test`: one Vitest run over the test files and folders that were named — only the tests whose name holds the
 * text after `-t`, when it is given. It is a report: no member reads it, and it writes nothing in the tree.
 */
function test(words: string[]): number {
  const flag = words.indexOf('-t');
  const named = flag === -1 ? undefined : words[flag + 1];
  const files = flag === -1 ? words : [...words.slice(0, flag), ...words.slice(flag + 2)];
  if (files.length === 0 || (flag !== -1 && named === undefined) || files.some((file) => file === '' || file.startsWith('-'))) {
    console.error(USAGE);
    return 2;
  }
  const started = Date.now();
  const run = vitest(named, files) ?? { tests: [], broken: [noVitest.detail], exit: null, said: new Map<string, string>() };
  const { lines, exit } = tested(run, run.said, (Date.now() - started) / 1000);
  console.log(lines.join('\n'));
  return exit;
}

async function main([command, ...words]: string[]): Promise<number> {
  if (command === 'test') return test(words);
  const [id = '', ...given] = words;
  const serial = given.includes('--serial');
  const flags = given.filter((_, at) => at !== given.indexOf('--serial'));
  const isPhase = /^M\d+-P\d+$/.test(id);
  const accepting = command === 'chunk' && flags.length === 1 && flags[0] === '--accept';
  const cold = command === 'phase' && flags.length === 2 && flags[0] === '--cold' ? flags[1] : undefined;
  const known =
    (command === 'chunk' && /^[A-Za-z0-9][A-Za-z0-9-]*$/.test(id)) || ((command === 'phase' || command === 'friction') && isPhase);
  if (!known || (flags.length > 0 && !accepting && cold === undefined) || (serial && command === 'friction')) {
    console.error(USAGE);
    return 2;
  }
  if (command === 'friction') return friction(id);

  const switches = read('tools/gate.subjects.json');
  if (switches === undefined) {
    console.error(`usage: gate ${command} ${id} · no tools/gate.subjects.json in ${at()}`);
    return 2;
  }
  const subjects = JSON.parse(switches) as Record<string, boolean>;
  const ask: Ask = cold === undefined ? { id } : { id, cold };
  const how = { serial, ended: ({ id: each, result, seconds }: Ended) => console.error(`ended: ${report(each, result, seconds)[0]}`) };
  const members = (ids: string[]): Promise<Member[]> => Promise.all(ids.map((each) => member(each, ask, subjects)));
  const tree = async (): Promise<Result> => whole((await schedule(await members(['C1', 'C2', 'C3', 'C4']), how)).map(({ id: each, result }) => [each, result]));
  const results = await schedule(
    command === 'chunk'
      ? await members(['C1', 'C2', 'C3', 'C4', 'C5'])
      : [{ id: 'P1', run: tree }, { id: 'P2', after: ['P1'], run: () => acceptance(id) }, ...(await members(cold === undefined ? ['P3'] : ['P3', 'P4']))],
    how,
  );

  const { word, exit, failed, skipped } = verdict(results.map(({ result }) => result));
  for (const { id: each, result, seconds } of results) console.log(report(each, result, seconds).join('\n'));
  console.log(`gate ${command} ${id}: ${word} · ${failed} of ${results.length} failed · ${skipped} skipped`);
  if (accepting) console.log(await accept(exit === 1));
  return exit;
}

const removeHome = ownHome();
try {
  process.exitCode = await main(process.argv.slice(2));
} finally {
  removeHome();
}
