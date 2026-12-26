import { spawn } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** What the tests of `gate` and `bite` share: a tree of their own to check, and one real call of the tool. */

const repository = fileURLToPath(new URL('../..', import.meta.url));

export interface Reply {
  code: number | null;
  lines: string[];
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

/** Runs `bin/gate` or `bin/bite` against the tree at `root`, and gives its exit code and every line it printed. */
export function call(
  tool: 'gate' | 'bite',
  args: string[],
  options: { root: string; input?: string; env?: Record<string, string> },
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const child = spawn(join(repository, 'bin', tool), args, {
      cwd: options.root,
      env: { ...process.env, GATE_ROOT: options.root, ...options.env },
    });
    let printed = '';
    child.stdout.on('data', (chunk: Buffer) => (printed += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (printed += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, lines: printed.split('\n').filter((line) => line !== '') }));
    child.stdin.end(options.input ?? '');
  });
}
