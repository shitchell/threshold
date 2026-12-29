import { existsSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { logCommand, logSession, startSession } from './files';
import { call, type Io } from './index';
import { open } from './socket';

const freshHome = () => mkdtempSync(join(process.env.THRESHOLD_HOME ?? '', 'record-'));
const logOf = (home: string) => readFileSync(join(home, 'session.log'), 'utf8').split('\n');

/** One call of `threshold record` from `home`, in this process. */
async function record(home: string, args: string[]): Promise<{ code: number; lines: string[] }> {
  const lines: string[] = [];
  const print = (text: string) => void lines.push(...text.split('\n'));
  const io: Io = { out: print, err: print, home, url: undefined, open };
  return { code: await call('record', args, io), lines };
}

/** A home whose session log was started `seconds` ago, under the clock named. */
function startedAgo(clock: string, seconds: number): string {
  const home = freshHome();
  startSession(home, [`clock ${clock}`, 'seed 3']);
  const then = Date.now() / 1000 - seconds;
  utimesSync(join(home, 'session.log'), then, then);
  return home;
}

describe('the session log: one line for each command, and under a real clock the time between them', () => {
  it('under clock real, an advance line goes before a command sent a tenth of a second or more after the line before it', () => {
    const home = startedAgo('real', 2.5);
    logCommand(home, 'ada', 'poke', true);
    expect(logOf(home)).toEqual(['clock real', 'seed 3', expect.stringMatching(/^advance 2\.[5-9]s$/), 'ada> poke', '']);
  });

  it('under clock manual no time is written: the clock moves when advance says so, and that is a line of its own', () => {
    const home = startedAgo('manual', 2.5);
    logCommand(home, 'ada', 'poke', true);
    logSession(home, 'advance 20s');
    expect(logOf(home)).toEqual(['clock manual', 'seed 3', 'ada> poke', 'advance 20s', '']);
  });

  it('a new start begins the log anew', () => {
    const home = startedAgo('manual', 0);
    logCommand(home, 'ada', 'poke', true);
    startSession(home, ['clock manual', 'seed 4']);
    expect(logOf(home)).toEqual(['clock manual', 'seed 4', '']);
  });
});

describe('threshold record: the session log, as a scenario file', () => {
  it('writes the session with its seed and its Games, leaves the clock line out, notes what is not reproduced, and says what it wrote', async () => {
    const home = freshHome();
    startSession(home, ['clock manual', 'seed 7', 'games hub poke']);
    logCommand(home, 'ada', 'enter poke', true);
    logCommand(home, 'bo', 'enter  poke', true);
    logSession(home, 'advance 20s');
    logCommand(home, 'ada', 'pkoe', false);
    const file = join(home, 'found-it.scn');

    const reply = await record(home, [file]);
    expect(reply).toEqual({ code: 0, lines: ['wrote 4 steps · 2 travelers · seed 7 · 0 assertions — add at least one; a file with none fails'] });
    expect(readFileSync(file, 'utf8').split('\n')).toEqual([
      expect.stringMatching(/^# recorded .*a race narrower than a tenth of a second is not reproduced/),
      'seed 7',
      'games hub poke',
      'ada> enter poke',
      'bo> enter poke',
      'advance 20s',
      'ada! pkoe',
      '',
    ]);
  });

  it('with no command sent from this home: exit code 1, and no file is written', async () => {
    const home = freshHome();
    startSession(home, ['clock manual', 'seed 7']);
    const file = join(home, 'nothing.scn');
    const reply = await record(home, [file]);
    expect(reply.lines).toEqual([expect.stringContaining('nothing to record')]);
    expect(reply.code).toBe(1);
    expect(existsSync(file)).toBe(false);
  });

  it('over a file that is there: exit code 1, and the file is as it was', async () => {
    const home = freshHome();
    logCommand(home, 'ada', 'poke', true);
    const file = join(home, 'kept.scn');
    writeFileSync(file, 'ada> poke\n  + score 0 → 1\n');
    const reply = await record(home, [file]);
    expect(reply.lines).toEqual([expect.stringContaining('is there already')]);
    expect(reply.code).toBe(1);
    expect(readFileSync(file, 'utf8')).toBe('ada> poke\n  + score 0 → 1\n');
  });

  it('with no file named, or two: usage, exit code 2', async () => {
    const home = freshHome();
    expect(await record(home, [])).toEqual({ code: 2, lines: ['usage: threshold record <file.scn>'] });
    expect((await record(home, ['a.scn', 'b.scn'])).code).toBe(2);
  });
});
