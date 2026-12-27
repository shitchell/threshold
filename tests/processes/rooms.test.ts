import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const threshold = fileURLToPath(new URL('../../bin/threshold', import.meta.url));
const folder = () => mkdtempSync(join(tmpdir(), 'threshold-'));

interface Reply {
  code: number | null;
  lines: string[];
}

function call(home: string, args: string[]): Reply {
  const reply = spawnSync(threshold, args, { encoding: 'utf8', env: { ...process.env, THRESHOLD_HOME: home } });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

const room = (reply: Reply) => reply.lines.find((line) => line.includes('here:')) ?? '';
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(room(reply))?.[1] ?? '';

describe('a traveler enters a Game, shares its Room by code and leaves, through real processes and a real socket', () => {
  const home = folder();
  const got = {} as Record<'up' | 'ada' | 'bo' | 'left' | 'nowhere', Reply>;

  beforeAll(() => {
    got.up = call(home, ['up', '--seed', '7', '--fixtures', 'poke']);
    got.ada = call(home, ['do', '--as', 'ada', 'enter poke']);
    got.bo = call(home, ['do', '--as', 'bo', `enter ${codeOf(got.ada)}`]);
    got.left = call(home, ['do', '--as', 'ada', 'leave']);
    got.nowhere = call(home, ['do', '--as', 'ada', 'enter nowhere']);
  }, 120_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it('up with the fixture poke: the ready line ends with 8 games, 0 refused', () => {
    expect(got.up.code).toBe(0);
    expect(got.up.lines).toHaveLength(1);
    expect(got.up.lines[0]).toMatch(/ · 8 games, 0 refused$/);
  });

  it('ada enters poke: a block that shows the four-letter code of the Room, exit code 0', () => {
    expect(got.ada.code).toBe(0);
    expect(room(got.ada)).toMatch(/poke [A-Z]{4} · here: ada \(you\)/);
  });

  it('bo enters that code from a second process: his view names ada', () => {
    expect(got.bo.code).toBe(0);
    expect(room(got.bo)).toContain(`poke ${codeOf(got.ada)}`);
    expect(room(got.bo)).toContain('ada');
  });

  it('ada leaves: she is in the hall again', () => {
    expect(got.left.code).toBe(0);
    expect(room(got.left)).toMatch(/hub [A-Z]{4} · here: ada \(you\)/);
  });

  it('ada enters nowhere: refused, naming the nearest Game id, exit code 1', () => {
    expect(got.nowhere.code).toBe(1);
    expect(got.nowhere.lines[0]).toContain('nowhere');
    expect(got.nowhere.lines[0]).toContain('did you mean poke?');
  });
});

describe('which Games a server loads, as it is started', () => {
  const homes = [folder(), folder(), folder()] as const;
  const got = {} as Record<'narrowed' | 'trivia' | 'unknown' | 'noHub' | 'after', Reply>;

  beforeAll(() => {
    got.narrowed = call(homes[0], ['up', '--games', 'hub,trivia', '--fixtures', 'poke,sealed-door']);
    got.trivia = call(homes[0], ['do', '--as', 'ada', 'enter text-adventure']);
    got.unknown = call(homes[1], ['up', '--games', 'hub,trivai']);
    got.noHub = call(homes[2], ['up', '--games', 'trivia']);
    got.after = call(homes[2], ['look', '--as', 'ada']);
  }, 120_000);

  afterAll(() => {
    for (const home of homes) call(home, ['down']);
  }, 30_000);

  it('--games narrows to the Games it names, --fixtures adds, and a refused Game is counted as refused', () => {
    expect(got.narrowed.code).toBe(0);
    expect(got.narrowed.lines[0]).toMatch(/ · 4 games, 1 refused$/);
  });

  it('a Game that was narrowed away is no door: entering it is refused', () => {
    expect(got.trivia.code).toBe(1);
    expect(got.trivia.lines[0]).toContain('text-adventure');
  });

  it('a name that is no Game stops the start in one line that names it and the nearest id, exit code 2', () => {
    expect(got.unknown.code).toBe(2);
    expect(got.unknown.lines).toHaveLength(1);
    expect(got.unknown.lines[0]).toContain('trivai');
    expect(got.unknown.lines[0]).toContain('did you mean trivia?');
  });

  it('a start with no hub among its Games is refused in one line, exit code 2, and no server is left', () => {
    expect(got.noHub.code).toBe(2);
    expect(got.noHub.lines).toHaveLength(1);
    expect(got.noHub.lines[0]).toContain('hub');
    expect(got.after.code).toBe(2);
  });
});
