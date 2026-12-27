import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { report, subject, tested, verdict, whole, type Result } from './gate/checks';
import { frictionBlock } from './gate/friction';
import { at, listed, noVitest, ownHome, read, tests, vitest } from './gate/tree';

/**
 * `gate`: every mechanical check in one call. One line per member, then the aggregate.
 * It exits 0 when all passed, 1 when something failed, 2 on a misuse, 3 when something was skipped and nothing failed.
 * `gate test` is beside the members: what is red in the test files it is given, for a worker who is building.
 */

const USAGE = "usage: gate chunk <id> [--accept] · gate phase <phase> [--cold <home>] · gate friction <phase> · gate test <file or folder…> [-t '<part of a test name>']";

/** A member is one file, `gate/members/<id>.ts`: its default export looks at the tree and gives the member's result. */
type Member = (ask: Ask) => Result | Promise<Result>;

interface Ask {
  /** The chunk or the phase that was named. */
  id: string;
  /** The home folder of the cold player, when one was given. */
  cold?: string;
}

async function member(id: string, ask: Ask, subjects: Record<string, boolean>): Promise<Result> {
  const file = new URL(`./gate/members/${id}.ts`, import.meta.url);
  const standing = subject(id, subjects, existsSync(file));
  if (standing === 'none') return { state: 'skipped-no-subject', detail: id === 'P4' ? 'its checker is not built' : 'switched off in tools/gate.subjects.json', failures: [] };
  if (standing === 'unbuilt') return { state: 'fail', detail: `switched on, and tools/gate/members/${id}.ts does not exist`, failures: [] };
  return ((await import(file.href)) as { default: Member }).default(ask);
}

/** P2: the phase's list and, in the last phase of its milestone, the milestone's list too. */
function acceptance(phase: string): Result {
  const [milestone = '', number = ''] = phase.split('-P');
  const lists = existsSync(at('tests/acceptance')) ? readdirSync(at('tests/acceptance')) : [];
  const phases = lists.flatMap((file) => new RegExp(`^${milestone}-P(\\d+)\\.list$`).exec(file)?.[1] ?? []);
  const last = Math.max(...phases.map(Number)) === Number(number);
  const proofs = [listed(`${phase}.list`), ...(last ? [listed(`${milestone}.list`)] : [])];
  return {
    state: proofs.find((each) => each.state !== 'pass')?.state ?? 'pass',
    detail: proofs.map((each) => each.detail).join(' · '),
    failures: proofs.flatMap((each) => each.failures),
  };
}

/** Raises the count C2 holds a later run to. It never lowers it, and a failed gate raises nothing. */
function accept(failed: boolean): string {
  const file = at('.ai/gate-baseline.json');
  const baseline = JSON.parse(readFileSync(file, 'utf8')) as { C2: { run: number } };
  const ran = (tests()?.tests ?? []).filter((test) => test.status !== 'skipped').length;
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
  const [id = '', ...flags] = words;
  const isPhase = /^M\d+-P\d+$/.test(id);
  const accepting = command === 'chunk' && flags.length === 1 && flags[0] === '--accept';
  const cold = command === 'phase' && flags.length === 2 && flags[0] === '--cold' ? flags[1] : undefined;
  const known =
    (command === 'chunk' && /^[A-Za-z0-9][A-Za-z0-9-]*$/.test(id)) || ((command === 'phase' || command === 'friction') && isPhase);
  if (!known || (flags.length > 0 && !accepting && cold === undefined)) {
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
  const run = async (ids: string[]): Promise<[string, Result][]> => {
    const results: [string, Result][] = [];
    for (const each of ids) results.push([each, await member(each, ask, subjects)]);
    return results;
  };
  const results =
    command === 'chunk'
      ? await run(['C1', 'C2', 'C3', 'C4', 'C5'])
      : [['P1', whole(await run(['C1', 'C2', 'C3', 'C4']))] as [string, Result], ['P2', acceptance(id)] as [string, Result], ...(await run(cold === undefined ? ['P3'] : ['P3', 'P4']))];

  const { word, exit, failed, skipped } = verdict(results.map(([, result]) => result));
  for (const [each, result] of results) console.log(report(each, result).join('\n'));
  console.log(`gate ${command} ${id}: ${word} · ${failed} of ${results.length} failed · ${skipped} skipped`);
  if (accepting) console.log(accept(exit === 1));
  return exit;
}

const removeHome = ownHome();
try {
  process.exitCode = await main(process.argv.slice(2));
} finally {
  removeHome();
}
