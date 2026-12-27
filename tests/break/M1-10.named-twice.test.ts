import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Break, M1-10: the first Check line with a Game named twice. `--games a,b` narrows the Games of `games/` and
 * `--fixtures a,b` adds from `tests/fixtures/games/`: both name Games, and a Game named twice is still one Game.
 * A start that is handed one may count it once, or refuse the whole start in one line. It may not count a Game that
 * is not there, and it may not take the hub named twice for two hubs.
 */

const threshold = fileURLToPath(new URL('../../bin/threshold', import.meta.url));

interface Reply {
  code: number | null;
  lines: string[];
}

function call(home: string, args: string[]): Reply {
  const reply = spawnSync(threshold, args, { encoding: 'utf8', env: { ...process.env, THRESHOLD_HOME: home } });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

/** One start in a home of its own, and what it came to. */
function start(...args: string[]) {
  const home = mkdtempSync(join(process.env.THRESHOLD_HOME ?? tmpdir(), 'home-'));
  const up = call(home, ['up', '--seed', '7', ...args]);
  const after = call(home, ['look', '--as', 'ada']);
  const counted = / · (\d+ games, \d+ refused)$/.exec(up.lines[0] ?? '')?.[1];
  const whole = up.code === 2 && up.lines.length === 1 && after.code === 2;
  return {
    home,
    /** Whether a server is there afterwards. */
    kind: after.code === 0 ? 'started' : 'refused',
    /** The count its ready line ends with; or that it was refused in one line and left no server; or else all it printed. */
    outcome: up.code === 0 && counted !== undefined ? counted : whole ? `refused: ${up.lines[0]}` : `exit ${up.code}: ${up.lines.join(' | ')}`,
  };
}

describe('a start that names a Game twice', () => {
  const got = {} as Record<'fixture' | 'game' | 'hub', ReturnType<typeof start>>;

  beforeAll(() => {
    got.fixture = start('--games', 'hub', '--fixtures', 'poke,poke');
    got.game = start('--games', 'hub,trivia,trivia');
    got.hub = start('--games', 'hub,hub');
  }, 180_000);

  afterAll(() => {
    for (const each of Object.values(got)) call(each.home, ['down']);
  }, 60_000);

  it('--fixtures poke,poke beside the hub: the ready line counts 2 games, or the start is refused whole', () => {
    expect(got.fixture.outcome).toMatch(/^2 games, 0 refused$|^refused: /);
  });

  it('--games hub,trivia,trivia: the ready line counts 2 games, or the start is refused whole', () => {
    expect(got.game.outcome).toMatch(/^2 games, 0 refused$|^refused: /);
  });

  it('--games hub,hub: the hub named twice fares as trivia named twice does, and is not two hubs', () => {
    expect(got.hub.outcome).toMatch(/^1 games?, 0 refused$|^refused: /);
    expect(got.hub.kind).toBe(got.game.kind);
  });
});
