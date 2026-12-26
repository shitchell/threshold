import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, relative, resolve, sep } from 'node:path';
import { noReport, root, vitest, type Ran } from '../gate/tree';

/**
 * `bite` with no test name: which tests does this break turn red? The break is made in a copy of the tree, in a new
 * temporary folder, with the tree's packages linked: a copy of HEAD, or with `--uncommitted` of the working files as
 * they stand. The tests run there, as the copy's own, or with `--by` one command runs there in their place and its exit
 * code is the verdict. What is red in the copy without the break is named apart and not counted. No file of the tree is
 * written, nothing is recorded, and the copy is removed.
 */

const lastLine = (text: string): string => text.trim().split('\n').at(-1) ?? '';

/**
 * Packs the tree into one archive: HEAD, or the working files — each tracked file as it is on disk and each untracked
 * file that is not ignored, without the deleted ones. Gives what went wrong, or nothing.
 */
function pack(working: boolean, archive: string): string | undefined {
  if (!working) {
    const head = spawnSync('git', ['archive', `--output=${archive}`, 'HEAD'], { cwd: root, encoding: 'utf8' });
    return head.status === 0 ? undefined : `git archive HEAD: ${lastLine(head.stderr)}`;
  }
  const listed = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
  if (listed.status !== 0) return `git ls-files: ${lastLine(listed.stderr)}`;
  const standing = [...new Set(listed.stdout.split('\0'))].filter((path) => path !== '' && lstatSync(join(root, path), { throwIfNoEntry: false }) !== undefined);
  const packed = spawnSync('tar', ['-cf', archive, '--null', '--no-recursion', '--files-from=-'], { cwd: root, input: standing.join('\0'), encoding: 'utf8' });
  return packed.status === 0 ? undefined : `tar: ${lastLine(packed.stderr)}`;
}

/** Links what one `node_modules` folder of the tree holds into the copy's: a package of the tree itself as the copy's own, any other as the tree's. */
function link(from: string, into: string, copy: string): void {
  mkdirSync(into);
  for (const name of readdirSync(from)) {
    if (name.startsWith('@')) link(join(from, name), join(into, name), copy);
    else if (!name.startsWith('.') || name === '.bin') {
      const inside = relative(root, realpathSync(join(from, name)));
      const own = inside.split(sep)[0] !== '..' && !inside.split(sep).includes('node_modules');
      symlinkSync(own ? join(copy, inside) : join(from, name), join(into, name));
    }
  }
}

/** What one run shows red, each with the line that names it: a failed test under its id, a file that did not load under its path. */
function reds(run: Ran): Map<string, string> {
  const lines = new Map<string, string>();
  for (const test of run.tests) if (test.status === 'failed') lines.set(test.id, `red: ${test.id}`);
  for (const file of run.broken) lines.set(file.split(': ')[0] ?? file, `did not load: ${file}`);
  return lines;
}

/** The exit code: 0 when the break turned something red, 1 when it turned nothing red. `misuse` ends the call with 2. */
export function biteInCopy(args: string[], misuse: (why: string) => never): number {
  const said: { file?: string; from?: string; to?: string; by?: string } = {};
  let only: string[] = [];
  let working = false;
  for (const words = [...args]; words.length > 0; ) {
    const word = words.shift();
    if (word === '--in') said.file = words.shift();
    else if (word === '--replace') [said.from, said.to] = [words.shift(), words.shift()];
    else if (word === '--uncommitted') working = true;
    else if (word === '--by') said.by = words.shift() ?? misuse('--by needs a command');
    else if (word === '--') only = words.splice(0);
    else misuse(`with no test name, ${word} means nothing`);
  }
  const { file, from, to, by } = said;
  if (file === undefined || from === undefined || to === undefined) misuse('--in and --replace are both needed');
  if (by !== undefined && only.length > 0) misuse('--by runs its command in place of the tests, so no test files go after --');
  const copied = working ? 'working files' : 'committed tree';

  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'bite-')));
  process.on('exit', () => rmSync(folder, { recursive: true, force: true }));
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(1));
  const [packed, copy] = [join(folder, 'tree.tar'), join(folder, 'tree')];
  mkdirSync(copy);
  const unpacked = pack(working, packed) ?? (spawnSync('tar', ['-xf', packed, '-C', copy]).status === 0 ? undefined : `tar could not unpack ${packed}`);
  if (unpacked !== undefined) misuse(`${root} has no ${copied} to copy · ${unpacked}`);

  const held = readdirSync(copy, { recursive: true, encoding: 'utf8' });
  const inside = relative(root, resolve(file));
  if (!held.includes(inside)) misuse(`no file ${file} in the ${copied}`);
  const target = join(copy, inside);
  const text = readFileSync(target, 'utf8');
  const found = text.split(from).length - 1;
  if (found !== 1 || from === to) misuse(`"${from}" must be in ${file}, as ${working ? 'it stands' : 'committed'}, exactly once and differ from its replacement; it is there ${found} times`);

  for (const path of ['', ...held]) {
    const packages = join(root, path, 'node_modules');
    if (existsSync(packages)) link(packages, join(copy, path, 'node_modules'), copy);
  }
  process.env.GATE_ROOT = copy;
  process.env.PATH = `${join(copy, 'bin')}${delimiter}${process.env.PATH ?? ''}`;
  /** One run of the check in the copy — the command, or the tests of `files` — with how many ran and what is red. */
  const check = (files: string[]): { ran: number; red: Map<string, string>; none: string | undefined } => {
    if (by !== undefined) {
      const { status, signal } = spawnSync(by, { shell: true, cwd: copy, stdio: 'ignore' });
      return { ran: 1, red: new Map(status === 0 || status === 3 ? [] : [[by, `red: ${by} · exit ${status ?? signal}`]]), none: undefined };
    }
    const run = vitest(undefined, files, copy) ?? misuse('node_modules/.bin/vitest did not start · pnpm install --frozen-lockfile');
    return { ran: run.tests.filter((test) => test.status !== 'skipped').length, red: reds(run), none: run.broken.find((entry) => entry.startsWith(noReport)) };
  };

  writeFileSync(target, text.replace(from, () => to));
  const { ran, red, none } = check(only);
  if (none !== undefined || ran + red.size === 0) misuse(`no test ran${only.length === 0 ? '' : ` for ${only.join(' ')}`}${none === undefined ? '' : ` · ${none}`}`);

  let whole = new Map<string, string>();
  if (red.size > 0) {
    writeFileSync(target, text);
    whole = check([...new Set([...red.keys()].map((key) => key.split(' > ')[0] ?? key))]).red;
  }
  const turned = [...red].filter(([key]) => !whole.has(key)).map(([, line]) => line);
  const already = [...red.keys()].filter((key) => whole.has(key));
  for (const line of turned) console.log(line);
  for (const key of already) console.log(`red without the break: ${key}`);
  const unloaded = turned.filter((line) => line.startsWith('did not load: ')).length;
  const apart = `${unloaded > 0 ? `, ${unloaded} did not load` : ''}${already.length > 0 ? `, ${already.length} red without the break` : ''}`;
  console.log(`${turned.length - unloaded} red of ${ran} run${apart} · made in a copy${working ? ' of the working files' : ''} · nothing recorded`);
  return turned.length > 0 ? 0 : 1;
}
