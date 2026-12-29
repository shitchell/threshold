import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { runFile } from '../modules/text/scenario';

const root = fileURLToPath(new URL('..', import.meta.url));

/** The folders that hold scenario files: `tests/scenarios/`, and the `tests/` of each Game. */
const folders = [
  'tests/scenarios',
  ...readdirSync(join(root, 'games'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join('games', entry.name, 'tests')),
].filter((folder) => existsSync(join(root, folder)));

/** Every `.scn` file under them, by its path from the root: the set of gate member C3. */
const files = folders.flatMap((folder) =>
  readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.scn'))
    .sort()
    .map((file) => join(folder, file)),
);

/**
 * Each file is a test: it is played as `threshold run <file>` plays it, in one process. The pass of a file marked `ws`
 * through real processes is not made here: `threshold run` makes it, and gate member P3 asks for it.
 */
describe('the scenario files, each played in one process as threshold run plays it', () => {
  it('there is at least one', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s', async (file) => {
    const home = mkdtempSync(join(process.env.THRESHOLD_HOME ?? '', 'run-'));
    const ran = await runFile(basename(file), readFileSync(join(root, file), 'utf8'), { home, path: file, stem: basename(file, '.scn'), processes: false });
    expect(ran.lines.filter((line) => !line.startsWith('ok'))).toEqual([]);
    expect(ran.verdict).toBe('ok');
  });
});
