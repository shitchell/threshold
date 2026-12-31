import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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
 * What C3 runs in a steered tree, in place of the text client: it does what `SUBJECT` says. `hangs`: it starts a
 * process in a session of its own, as `up` starts a server, and one beside itself, writes the pid of each and its own
 * into the file `PIDS` names, and never ends. `serves`: it starts a server with the text client `CLIENT` names, writes
 * the server's pid and its own into that file, and never ends. `held`: it ends when the file `RELEASE` names is there.
 * `fails`: it prints what a run with a failed file prints, and exits 1. Otherwise it prints what a run of one file
 * that passed prints.
 */
const steered = `#!/bin/sh
case "$SUBJECT" in
  hangs)
    setsid sleep 600 &
    echo $! >> "$PIDS"
    sleep 600 &
    echo $! >> "$PIDS"
    echo $$ >> "$PIDS"
    wait
    ;;
  serves)
    "$CLIENT" up | sed -n 's/.* · pid \\([0-9][0-9]*\\) · .*/\\1/p' >> "$PIDS"
    echo $$ >> "$PIDS"
    sleep 600
    ;;
  held) until [ -e "$RELEASE" ]; do sleep 0.1; done ;;
  fails)
    echo 'FAIL one.scn:2 a line that nobody printed'
    echo '1 file · 0 passed · 1 failed · 0 skipped'
    exit 1
    ;;
esac
echo '1 file · 1 passed · 0 failed · 0 skipped'
`;

/** A committed tree, a package, whose C3 has a subject that each call steers: one scenario file, and that script as its text client. */
export function steeredTree(): string {
  const root = committedTree({
    'package.json': '{ "private": true, "type": "module" }\n',
    'tools/gate.subjects.json': '{ "C3": true, "C4": false, "P3": false }\n',
    'tests/scenarios/one.scn': 'a file the script never reads\n',
    'bin/threshold': steered,
  });
  chmodSync(join(root, 'bin/threshold'), 0o755);
  return root;
}

/** The pids a file holds, one a line: none, where the file is not there. */
export function pidsIn(file: string): number[] {
  try {
    return readFileSync(file, 'utf8').split('\n').filter((line) => line !== '').map(Number);
  } catch {
    return [];
  }
}

/** Whether a process runs: one that has ended, and that its parent has yet to take note of, does not. */
export function alive(pid: number): boolean {
  try {
    return !/^\d+ \(.*\) Z /.test(readFileSync(`/proc/${pid}/stat`, 'utf8'));
  } catch {
    return false;
  }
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

/** A reply of `bite`: its first line, which names its report, apart from what it printed after it. */
export interface Bitten extends Printed {
  first: string;
}

/**
 * One real call of `bite` against the tree at `root`, in a home of its own where `env` names none, so that its report
 * is written there and not in the temporary folder the call is given. `lines` and `out` are what it printed after its
 * first line.
 */
export async function biteCall(args: string[], options: { root: string; env?: Record<string, string | undefined> }): Promise<Bitten> {
  const { code, lines, out } = await call('bite', args, { root: options.root, env: { THRESHOLD_HOME: emptyFolder(), ...options.env } });
  const first = out[0] ?? '';
  return { code, first, lines: lines.filter((line) => line !== first), out: out.slice(1) };
}
