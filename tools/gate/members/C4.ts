import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import type { Result } from '../checks';
import { load, type Checked } from '../load';
import { at, root } from '../tree';

/** The folders of one folder of the tree, by their paths from its root. */
const folders = (path: string): string[] =>
  existsSync(at(path))
    ? readdirSync(at(path), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => `${path}/${entry.name}`).sort()
    : [];

/** One call of the tree's own `threshold check` over the folders: a line for each, then the count. */
function check(over: string[]): Checked | undefined {
  if (over.length === 0) return { folders: over, lines: [], exit: null };
  const ran = spawnSync(at('bin/threshold'), ['check', ...over], { cwd: root, encoding: 'utf8' });
  return ran.error === undefined ? { folders: over, lines: ran.stdout.split('\n').filter((line) => line !== ''), exit: ran.status } : undefined;
}

/** C4 load: every Game under `games/` is accepted, and every fixture under `tests/fixtures/refused/<code>/` is refused with that code. */
export default function loads(): Result {
  const games = check(folders('games').filter((folder) => existsSync(at(folder, 'game.ts'))));
  const fixtures = check(folders('tests/fixtures/refused').flatMap(folders));
  if (games === undefined || fixtures === undefined) return { state: 'skipped-no-threshold', detail: 'bin/threshold did not start · pnpm install --frozen-lockfile', failures: [] };
  return load(games, fixtures);
}
