import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, relative, resolve, sep } from 'node:path';
import { noReport, root, vitest, type Ran } from '../gate/tree';

/**
 * `bite` with no test name: which tests does this break turn red? The break is made in a copy of the committed tree —
 * HEAD, in a new temporary folder, with the tree's packages linked — and the tests run there, as the copy's own. A test
 * that is red in the copy without the break is named apart and not counted. No file of the tree is written, nothing is
 * recorded, and the copy is removed.
 */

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
  const said: { file?: string; from?: string; to?: string } = {};
  let only: string[] = [];
  for (const words = [...args]; words.length > 0; ) {
    const word = words.shift();
    if (word === '--in') said.file = words.shift();
    else if (word === '--replace') [said.from, said.to] = [words.shift(), words.shift()];
    else if (word === '--') only = words.splice(0);
    else misuse(`with no test name, ${word} means nothing`);
  }
  const { file, from, to } = said;
  if (file === undefined || from === undefined || to === undefined) misuse('--in and --replace are both needed');

  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'bite-')));
  process.on('exit', () => rmSync(folder, { recursive: true, force: true }));
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(1));
  const [packed, copy] = [join(folder, 'head.tar'), join(folder, 'tree')];
  mkdirSync(copy);
  const archive = spawnSync('git', ['archive', `--output=${packed}`, 'HEAD'], { cwd: root, encoding: 'utf8' });
  if (archive.status !== 0 || spawnSync('tar', ['-xf', packed, '-C', copy]).status !== 0) misuse(`${root} has no committed tree to copy · git archive HEAD: ${archive.stderr.trim().split('\n').at(-1) ?? ''}`);

  const inside = relative(root, resolve(file));
  const target = join(copy, inside);
  if (inside.split(sep)[0] === '..' || !existsSync(target)) misuse(`no file ${file} in the committed tree`);
  const text = readFileSync(target, 'utf8');
  const found = text.split(from).length - 1;
  if (found !== 1 || from === to) misuse(`"${from}" must be in ${file}, as committed, exactly once and differ from its replacement; it is there ${found} times`);

  for (const path of ['', ...readdirSync(copy, { recursive: true, encoding: 'utf8' })]) {
    const packages = join(root, path, 'node_modules');
    if (existsSync(packages)) link(packages, join(copy, path, 'node_modules'), copy);
  }
  process.env.GATE_ROOT = copy;
  process.env.PATH = `${join(copy, 'bin')}${delimiter}${process.env.PATH ?? ''}`;
  const run = (files: string[]): Ran => vitest(undefined, files, copy) ?? misuse('node_modules/.bin/vitest did not start · pnpm install --frozen-lockfile');

  writeFileSync(target, text.replace(from, () => to));
  const broken = run(only);
  const ran = broken.tests.filter((test) => test.status !== 'skipped').length;
  const red = reds(broken);
  const none = broken.broken.find((entry) => entry.startsWith(noReport));
  if (none !== undefined || ran + red.size === 0) misuse(`no test ran${only.length === 0 ? '' : ` for ${only.join(' ')}`}${none === undefined ? '' : ` · ${none}`}`);

  let whole = new Map<string, string>();
  if (red.size > 0) {
    writeFileSync(target, text);
    whole = reds(run([...new Set([...red.keys()].map((key) => key.split(' > ')[0] ?? key))]));
  }
  const turned = [...red].filter(([key]) => !whole.has(key)).map(([, line]) => line);
  const already = [...red.keys()].filter((key) => whole.has(key));
  for (const line of turned) console.log(line);
  for (const key of already) console.log(`red without the break: ${key}`);
  const unloaded = turned.filter((line) => line.startsWith('did not load: ')).length;
  const apart = `${unloaded > 0 ? `, ${unloaded} did not load` : ''}${already.length > 0 ? `, ${already.length} red without the break` : ''}`;
  console.log(`${turned.length - unloaded} red of ${ran} run${apart} · made in a copy · nothing recorded`);
  return turned.length > 0 ? 0 : 1;
}
