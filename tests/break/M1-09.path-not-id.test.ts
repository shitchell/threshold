import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Break, M1-09: `threshold check <path>` must read the folder the path names. A path whose words happen to be an
 * installed Game's id, or that only leads somewhere when read from `games/`, must not get that other folder's verdict.
 */

const root = fileURLToPath(new URL('../..', import.meta.url));

/** One real call of `threshold check`, made in the folder given: its exit code and every line it printed. */
function check(cwd: string, ...args: string[]): { code: number | null; lines: string[] } {
  const reply = spawnSync(join(root, 'bin/threshold'), ['check', ...args], { cwd, encoding: 'utf8' });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

/** A folder that holds its own `trivia/game.ts`: a text Game with vitality unwritten, which is refused wherever it stands. */
const own = join(root, 'tests/break/M1-09/own');

describe('threshold check ./trivia, called in a folder that holds its own trivia', () => {
  const reply = check(own, './trivia');

  it('reads the folder the path names, and refuses its text Game for the vitality it leaves unwritten', () => {
    expect(reply.lines[0]).toContain('trivia · REFUSED core-unwritten · vitality');
  });

  it('does not print the verdict of the installed trivia', () => {
    expect(reply.lines.join('\n')).not.toContain('spine rounds');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('the same folder, named by a path that is no Game id', () => {
  const reply = check(own, '../own/trivia');

  it('is refused for the vitality it leaves unwritten', () => {
    expect(reply.lines[0]).toContain('trivia · REFUSED core-unwritten · vitality');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('threshold check, given a path that leads nowhere from the folder it is called in', () => {
  const elsewhere = tmpdir();
  const path = '../tests/fixtures/games/wrote-vitality';
  const reply = check(elsewhere, path);

  it('is given a path that names no folder there, and no folder of games/', () => {
    expect(existsSync(resolve(elsewhere, path, 'game.ts'))).toBe(false);
    expect(existsSync(join(root, 'games', 'wrote-vitality'))).toBe(false);
  });

  it('checks no Game', () => {
    expect(reply.lines.join('\n')).not.toMatch(/ACCEPTED|REFUSED/);
  });

  it('exits 2, as for any name that is no Game', () => {
    expect(reply.code).toBe(2);
  });
});
