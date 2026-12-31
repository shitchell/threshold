import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { biteInCopy, tail } from './bite/copy';
import { biteWith } from './bite/with';
import { begin } from './gate/report';
import { at, root, vitest } from './gate/tree';

/**
 * `bite`: break one place, see the check go red, restore the file, see it green again, and record the cycle.
 * The check is the Vitest tests whose name holds the first argument, or the command given with `--by`, whose exit
 * code is read as every tool of this build gives it: 0 and 3 (something was skipped, nothing failed) are green.
 * A check that stays green on the broken file prints `DID NOT BITE` and exits 1: it is a test that cannot fail.
 * Before the line of a cycle whose check is a command come the last lines of what the command printed — its output,
 * then what it wrote as an error — in the red run and in the run with the break put back, each under a heading.
 * With no name it asks the other question — what does this break turn red: which tests, or one command? — in a copy
 * of the committed tree or of the working files, for one break or for each break of a `--breaks` file, and with `-t`
 * of the tests whose name holds its text only: `./bite/copy`. With `--with` first it makes no break: it runs test
 * files in a copy of the committed tree that holds files of the caller's own, and prints their verdict: `./bite/with`.
 * Every call first prints `report: <path> · pid <n> · load <n>`, as a gate does: the file, in the folder `bite` of the
 * caller's home — of the temporary folder, where the caller names no home — holds each line the call prints, as it is
 * printed, and last `exit <n>`. `gate wait <path>` waits on it; with no path, `gate wait` reads a gate's reports only.
 */

const filed = begin(join(process.env.THRESHOLD_HOME ?? tmpdir(), 'bite'), 'bite');
for (const stream of ['log', 'error'] as const) {
  const print = console[stream];
  console[stream] = (line: string): void => print(filed(line));
}
process.on('exit', (code) => filed(`exit ${code}`));

function misuse(why: string): never {
  const replace = "--in <file> --replace '<text>' '<its replacement>'";
  console.error(`usage: bite "<test name>" ${replace} [--by '<command>'] · or, in a copy, for every test the break turns red: bite [--uncommitted] ${replace} [--by '<command>' | -- <test files or folders, a .scn file played by threshold run>] · or, for several breaks in that one copy, --breaks <file> [--never-red] in place of --in and --replace: a JSON list of { "in", "replace", "with" }, and with --never-red each test that no break turned red is named · and in a copy, where no --by is given, -t '<part of a test name>' runs only the tests whose name holds it · or, with no break, to run test files in a copy of the committed tree that holds files or folders of yours: bite --with <path>[=<path in the tree>]… -- <test files>, a .scn among them played by threshold run; each path lands where it is in the tree, and one outside the tree where its = says · every call first prints report: <file>, which gate wait <file> waits on · ${why}`);
  process.exit(2);
}

const [name, ...words] = process.argv.slice(2);
if (name?.startsWith('--') === true) {
  try {
    process.exit((name === '--with' ? biteWith : biteInCopy)([name, ...words], misuse));
  } catch (error) {
    misuse(error instanceof Error ? error.message : String(error));
  }
}
const after = (flag: string, offset = 1): string | undefined => (words.includes(flag) ? words[words.indexOf(flag) + offset] : undefined);
const [file, from, to, by] = [after('--in'), after('--replace'), after('--replace', 2), after('--by')];
if (words.includes('--breaks')) misuse('--breaks takes no test name: it asks what each break turns red');
if (name === undefined || file === undefined || from === undefined || to === undefined) misuse('a name, --in and --replace are all needed');
if (words.includes('--by') && by === undefined) misuse('--by needs a command');

const path = resolve(file);
if (!existsSync(path)) misuse(`no file ${file}`);
const original = readFileSync(path);
const text = original.toString('utf8');
const found = text.split(from).length - 1;
if (found !== 1 || from === to) misuse(`"${from}" must be in ${file} exactly once and differ from its replacement; it is there ${found} times`);

/** One run of the check: red or green, what it said, the last lines a command printed, and how many tests the name took in. */
function check(): { red: boolean; said: string; printed: string[]; matched: number } {
  if (by !== undefined) {
    const ran = spawnSync(by, { shell: true, cwd: root, encoding: 'utf8' });
    const said = `${ran.stdout}${ran.stderr}`.trim().split('\n').at(-1) ?? '';
    return { red: ran.status !== 0 && ran.status !== 3, said: said === '' ? `exit ${ran.status}` : said, printed: tail(`${ran.stdout}${ran.stderr}`), matched: 1 };
  }
  const run = vitest(name);
  if (run === undefined) misuse('node_modules/.bin/vitest did not start · pnpm install --frozen-lockfile');
  const failed = run.tests.filter((test) => test.status === 'failed').map((test) => run.said.get(test.id) ?? test.id);
  const said = [...failed, ...run.broken][0];
  return { red: said !== undefined, said: said ?? '', printed: [], matched: run.tests.filter((test) => test.status !== 'skipped').length + run.broken.length };
}

const restore = (): void => writeFileSync(path, original);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    restore();
    process.exit(1);
  });
}

let broken: ReturnType<typeof check>;
try {
  writeFileSync(path, text.replace(from, () => to));
  broken = check();
} finally {
  restore();
}
if (broken.matched === 0) misuse(`no test is named "${name}"`);
if (!broken.red) {
  console.log(`DID NOT BITE: "${name}" stayed green with ${file} broken · file restored · nothing recorded`);
  process.exit(1);
}

const restored = check();
const identical = readFileSync(path).equals(original);
for (const [heading, lines] of [['the red run', broken.printed], ['the run with the break put back', restored.printed]] as const) {
  if (lines.length > 0) console.log([`${heading}, its last lines:`, ...lines].join('\n'));
}
if (restored.red || !identical) {
  console.log(`broken → red: ${broken.said} · restored → ${restored.red ? `STILL RED: ${restored.said}` : 'green'}${identical ? '' : ', FILE NOT IDENTICAL'} · nothing recorded`);
  process.exit(1);
}
const bites = process.env.BITES_FILE ?? at('.ai/bites.md');
const cycle = `broken → red: ${broken.said} · restored → green, file identical`;
appendFileSync(bites, `- ${new Date().toISOString().slice(0, 10)} · ${name} · ${file}: \`${from}\` → \`${to}\`${by === undefined ? '' : ` · by \`${by}\``} · ${cycle}\n`);
console.log(`${cycle} · recorded in ${process.env.BITES_FILE ?? '.ai/bites.md'}`);
