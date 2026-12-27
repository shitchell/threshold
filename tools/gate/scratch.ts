import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** What the tests of `gate` and `bite` share: a tree of their own to check, and one real call of the tool. */

const repository = fileURLToPath(new URL('../..', import.meta.url));

export interface Reply {
  code: number | null;
  lines: string[];
}

/** A reply, and the lines among its lines that the tool printed: its output, without what it wrote as an error. */
export interface Printed extends Reply {
  out: string[];
}

const made: string[] = [];

/** A folder of the test's own, with nothing in it. */
export function emptyFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'gate-'));
  made.push(folder);
  return folder;
}

/** Removes every folder this file made. A test file calls it once, when its tests are over. */
export function removeFolders(): void {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
}

/** A copy of `tests/fixtures/gate/tree`, which a test may break and write in. It borrows this repository's packages. */
export function scratchTree(): string {
  const root = emptyFolder();
  cpSync(join(repository, 'tests/fixtures/gate/tree'), root, { recursive: true });
  symlinkSync(join(repository, 'node_modules'), join(root, 'node_modules'));
  return root;
}

/** The lines `git` prints for one call made at `root`. */
export function git(root: string, ...args: string[]): string[] {
  return spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout.split('\n').filter((line) => line !== '');
}

/**
 * The fixture tree with `files` added, as a git repository of its own whose one commit holds all of it: what a test
 * writes in it afterwards is uncommitted. Its `node_modules` is a folder of its own, one link for each of this
 * repository's packages, so a test can link a package of the tree beside them.
 */
export function committedTree(files: Record<string, string> = {}): string {
  const root = emptyFolder();
  cpSync(join(repository, 'tests/fixtures/gate/tree'), root, { recursive: true });
  for (const [path, text] of Object.entries({ '.gitignore': 'node_modules\n', ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git(root, 'init', '-q');
  git(root, 'add', '--', '.');
  git(root, 'commit', '-q', '-m', 'the tree');
  mkdirSync(join(root, 'node_modules'));
  for (const name of readdirSync(join(repository, 'node_modules'))) symlinkSync(join(repository, 'node_modules', name), join(root, 'node_modules', name));
  return root;
}

/**
 * Runs `bin/gate` or `bin/bite` against the tree at `root`, and gives its exit code and every line it printed. The
 * tool gets this process's environment with `env` over it; a name whose value is `undefined` is one it does not get.
 * The tool is this repository's, or that of the copy of this repository's tools at `tools`.
 */
export function call(
  tool: 'gate' | 'bite',
  args: string[],
  options: { root: string; input?: string; env?: Record<string, string | undefined>; tools?: string },
): Promise<Printed> {
  return new Promise((resolve, reject) => {
    const child = spawn(join(options.tools ?? repository, 'bin', tool), args, {
      cwd: options.root,
      env: { ...process.env, GATE_ROOT: options.root, ...options.env },
    });
    const lines = (text: string): string[] => text.split('\n').filter((line) => line !== '');
    let [all, printed] = ['', ''];
    child.stdout.on('data', (chunk: Buffer) => {
      all += chunk.toString();
      printed += chunk.toString();
    });
    child.stderr.on('data', (chunk: Buffer) => (all += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, lines: lines(all), out: lines(printed) }));
    child.stdin.end(options.input ?? '');
  });
}
