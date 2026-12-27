import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const threshold = join(root, 'bin/threshold');

/** The usage lines a home holds. */
const uses = (home: string): string[] =>
  existsSync(join(home, 'usage.log')) ? readFileSync(join(home, 'usage.log'), 'utf8').split('\n').filter((line) => line !== '') : [];

const oneHelp = [expect.stringMatching(/^help 0 \d+$/)];

/** What any test file of this tree does when its author gives the home no thought. The runs below run these two alone. */
const specimen = 'a test file that starts the text client';

describe(specimen, () => {
  it('names no home, and finds the one usage line in a new folder under the temporary folder', () => {
    const home = process.env.THRESHOLD_HOME ?? '';
    expect(spawnSync(threshold, ['help'], { stdio: 'ignore' }).status).toBe(0);
    expect(home.startsWith(`${tmpdir()}${sep}`)).toBe(true);
    expect(uses(home)).toEqual(oneHelp);
  });

  it('names a home of its own, and finds the usage line there and not in the folder it was given', () => {
    const given = uses(process.env.THRESHOLD_HOME ?? '');
    const own = mkdtempSync(join(tmpdir(), 'threshold-own-'));
    const reply = spawnSync(threshold, ['help'], { stdio: 'ignore', env: { ...process.env, THRESHOLD_HOME: own } });
    const [kept, after] = [uses(own), uses(process.env.THRESHOLD_HOME ?? '')];
    rmSync(own, { recursive: true });
    expect(reply.status).toBe(0);
    expect(kept).toEqual(oneHelp);
    expect(after).toEqual(given);
  });
});

describe('a Vitest run over this tree', () => {
  const made: string[] = [];
  const folder = (): string => made[made.push(mkdtempSync(join(tmpdir(), 'threshold-caller-'))) - 1] ?? '';

  /** One run of this file — of the two tests above alone, or of those `-t` names — started as a caller with this environment starts it: its exit code. */
  const run = (env: Record<string, string | undefined>, named = specimen): Promise<number | null> =>
    new Promise((resolve, reject) => {
      const vitest = spawn(join(root, 'node_modules/.bin/vitest'), ['run', '--root', root, 'tests/support/home.test.ts', '-t', named], {
        cwd: root,
        stdio: 'ignore',
        env: { ...process.env, ...env },
      });
      vitest.on('error', reject);
      vitest.on('close', resolve);
    });

  let caller: { home: string; temporary: string; state: string; temporaryOfNone: string };
  let exits: { homed: number | null; unhomed: number | null; none: number | null };

  beforeAll(async () => {
    caller = { home: folder(), temporary: folder(), state: folder(), temporaryOfNone: folder() };
    const [homed, unhomed, none] = await Promise.all([
      run({ THRESHOLD_HOME: caller.home, TMPDIR: caller.temporary }),
      run({ THRESHOLD_HOME: undefined, XDG_STATE_HOME: caller.state }),
      run({ TMPDIR: caller.temporaryOfNone }, 'no test has this name'),
    ]);
    exits = { homed, unhomed, none };
  }, 120_000);

  afterAll(() => {
    for (const each of made) rmSync(each, { recursive: true, force: true });
  });

  it('gives a test file that names no home a new folder under the temporary folder, whatever home the caller has', () => {
    expect(exits.homed).toBe(0);
  });

  it("writes nothing in the caller's home: a client the test file started added no line to its usage.log", () => {
    expect(exits.homed).toBe(0);
    expect(readdirSync(caller.home)).toEqual([]);
  });

  it('removes the home of the test file when the run is over: no usage.log is left under the temporary folder', () => {
    expect(exits.homed).toBe(0);
    expect(readdirSync(caller.temporary, { recursive: true }).filter((path) => String(path).endsWith('usage.log'))).toEqual([]);
  });

  it('leaves nothing in the temporary folder when -t left out every test of the file: the home it was given is removed all the same', () => {
    expect(exits.none).toBe(0);
    expect(readdirSync(caller.temporaryOfNone)).toEqual([]);
  });

  it('writes nothing under the state folder when the caller has no THRESHOLD_HOME', () => {
    expect(exits.unhomed).toBe(0);
    expect(readdirSync(caller.state)).toEqual([]);
  });
});
