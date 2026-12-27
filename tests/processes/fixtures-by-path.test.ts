import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const threshold = join(root, 'bin/threshold');
const folder = () => mkdtempSync(join(tmpdir(), 'threshold-'));

interface Reply {
  code: number | null;
  lines: string[];
}

/** One call of the text client for a home, started in `cwd`: its exit code and every line it printed. */
function call(home: string, args: string[], cwd = root): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const client = spawn(threshold, args, { cwd, env: { ...process.env, THRESHOLD_HOME: home } });
    let printed = '';
    client.stdout.on('data', (chunk: Buffer) => (printed += chunk.toString()));
    client.stderr.on('data', (chunk: Buffer) => (printed += chunk.toString()));
    client.on('error', reject);
    client.on('close', (code) => resolve({ code, lines: printed.split('\n').filter((line) => line !== '') }));
  });
}

/** `up` with what `--fixtures` is given, in a home of its own, and then some more calls there, one after another: what `up` gave, and the last of them. */
async function start(home: string, fixtures: string, then: string[][], cwd = root): Promise<[Reply, Reply]> {
  let last = await call(home, ['up', '--seed', '7', '--fixtures', fixtures], cwd);
  const up = last;
  for (const args of then) last = await call(home, args, cwd);
  return [up, last];
}

/** The line of a reply that says who is in the Room. */
const hall = (reply: Reply): string => reply.lines.find((line) => line.includes('here:')) ?? '';

describe('threshold up --fixtures, given the path of a folder', () => {
  const homes = { path: folder(), elsewhere: folder(), nowhere: folder(), empty: folder() };
  const got = {} as Record<keyof typeof homes, [Reply, Reply]>;

  beforeAll(async () => {
    const enter = ['ada', 'bo'].map((name) => ['do', '--as', name, 'enter poke']);
    [got.path, got.elsewhere, got.nowhere, got.empty] = await Promise.all([
      start(homes.path, 'tests/fixtures/games/poke', []),
      start(homes.elsewhere, 'paths/poke,refused/no-spine/bare', enter, join(root, 'tests/fixtures')),
      start(homes.nowhere, 'tests/break/nowhere', [['look', '--as', 'ada']]),
      start(homes.empty, 'tests/fixtures/games', []),
    ]);
  }, 120_000);

  afterAll(async () => {
    await Promise.all([homes.path, homes.elsewhere].map((home) => call(home, ['down'])));
  }, 30_000);

  it('the path of a fixture: the ready line ends with 8 games, 0 refused, as with its name', () => {
    expect(got.path[0].code).toBe(0);
    expect(got.path[0].lines).toHaveLength(1);
    expect(got.path[0].lines[0]).toMatch(/ · 8 games, 0 refused$/);
  });

  it('a path is read from the folder up is called in, and a Game the loader refuses is counted as refused', () => {
    expect(got.elsewhere[0].code).toBe(0);
    expect(got.elsewhere[0].lines[0]).toMatch(/ · 9 games, 1 refused$/);
  });

  it('the folder that is named is the Game, with its one seat: not the fixture of that name, which seats all', () => {
    expect(got.elsewhere[1].code).toBe(0);
    expect(hall(got.elsewhere[1])).toContain('here: ada · watching: bo (you)');
  });

  it('a path that leads nowhere ends up with one line that names it, an exit code that is not 0, and no server', () => {
    expect(got.nowhere[0].code).toBe(2);
    expect(got.nowhere[0].lines).toHaveLength(1);
    expect(got.nowhere[0].lines[0]).toContain('no game.ts in ');
    expect(got.nowhere[0].lines[0]).toContain('tests/break/nowhere');
    expect(got.nowhere[1].code).toBe(2);
  });

  it('a folder that holds no game file ends up the same way', () => {
    expect(got.empty[0].code).toBe(2);
    expect(got.empty[0].lines).toHaveLength(1);
    expect(got.empty[0].lines[0]).toContain('no game.ts in ');
    expect(got.empty[0].lines[0]).toContain('tests/fixtures/games');
  });
});
