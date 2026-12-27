import { existsSync, readdirSync } from 'node:fs';
import type { Result } from '../checks';
import { load, type Checked } from '../load';
import { at, ran } from '../tree';

/** The folders of one folder of the tree, by their paths from its root. */
const folders = (path: string): string[] =>
  existsSync(at(path))
    ? readdirSync(at(path), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => `${path}/${entry.name}`).sort()
    : [];

/** One call of the tree's own `threshold check` over the folders: a line for each, then the count. */
async function check(over: string[]): Promise<Checked | undefined> {
  if (over.length === 0) return { folders: over, lines: [], exit: null };
  const checked = await ran('bin/threshold', ['check', ...over]);
  return checked && { folders: over, lines: checked.stdout.split('\n').filter((line) => line !== ''), exit: checked.status };
}

/** C4 load: every Game under `games/` is accepted, and every fixture under `tests/fixtures/refused/<code>/` is refused with that code. */
export default async function loads(): Promise<Result> {
  const games = await check(folders('games').filter((folder) => existsSync(at(folder, 'game.ts'))));
  const fixtures = await check(folders('tests/fixtures/refused').flatMap(folders));
  if (games === undefined || fixtures === undefined) return { state: 'skipped-no-threshold', detail: 'bin/threshold did not start · pnpm install --frozen-lockfile', failures: [] };
  return load(games, fixtures);
}
