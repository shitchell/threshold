import { existsSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { world } from '../../tests/support/in-process';
import { logCommand, logSession, startSession, writeProfile } from './files';
import { call, type Io } from './index';
import { runFile } from './scenario';
import { parse } from './scenario/parse';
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

describe('the session log: a traveler made by a call that sends no command', () => {
  it('a first look, wait or play is the line that makes the traveler when the log is played, and a later one is no line', async () => {
    const { threshold, home } = world({ games: ['hub'], fixtures: ['poke'] });
    await threshold('look', '--as', 'cy');
    await threshold('wait', '--as', 'dee', '--timeout', '0s');
    await threshold('play', '--as', 'eve');
    await threshold('do', '--as', 'ada', 'enter poke');
    await threshold('look', '--as', 'cy');
    await threshold('wait', '--as', 'dee', '--timeout', '0s');
    await threshold('look', '--as', 'ada');
    expect(logOf(home)).toEqual(['cy> look', 'dee> look', 'eve> look', 'ada> enter poke', '']);
  });
});

describe('threshold record: the session log, as a scenario file', () => {
  it('a command that holds a hash is written with a backslash before it, so that no part of it reads as a note: the file plays it as it was sent', async () => {
    const home = freshHome();
    startSession(home, ['clock manual', 'seed 7', 'games hub poke']);
    logCommand(home, 'ada', 'poke #2', false);
    logCommand(home, 'ada', '#yolo', false);
    logCommand(home, 'ada', 'say a\\#b', false);
    expect(logOf(home).slice(3)).toEqual(['ada! poke \\#2', 'ada! \\#yolo', 'ada! say a\\\\#b', '']);
    const file = join(home, 'hash.scn');
    expect((await record(home, [file])).code).toBe(0);
    const read = parse(readFileSync(file, 'utf8'));
    expect('steps' in read ? read.steps.map((step) => ('command' in step ? step.command : step.kind)) : read).toEqual(['poke #2', '#yolo', 'say a\\#b']);
  });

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

  it('a name whose surface asks for imperial units is written as the header units bo imperial, and the file plays bo again in feet and inches: ada, who asks for none, is given no line', async () => {
    const { threshold, home } = world({ games: ['hub'], fixtures: ['vault'] });
    startSession(home, ['clock manual', 'seed 7', 'games hub vault']);
    writeProfile(home, 'bo', { units: 'imperial', servers: {} });
    const code = / ([A-Z]{4}) · here:/.exec((await threshold('do', '--as', 'ada', 'enter vault')).lines.join('\n'))?.[1] ?? '';
    await threshold('do', '--as', 'bo', `enter ${code}`);
    expect((await threshold('do', '--as', 'bo', 'measure')).lines).toContain('height 5 ft 11 in');
    const file = join(home, 'imperial.scn');

    expect((await threshold('record', file)).code).toBe(0);
    const written = readFileSync(file, 'utf8');
    expect(written.split('\n').slice(1)).toEqual(['seed 7', 'games hub vault', 'units bo imperial', 'ada> enter vault', `bo> enter ${code}`, 'bo> measure', '']);
    const again = await runFile('imperial.scn', `${written}  + height 5 ft 11 in\n  - 1.8 m\n`, { home: freshHome(), stem: 'imperial', processes: false });
    expect(again.lines).toEqual([expect.stringMatching(/^ok\s+imperial\.scn\s+3 steps · 2 asserts$/)]);
  });

  it('each name that sent a command and whose profile asks is given its line, metric as well, under the seed and the Games, in the order the names first sent: a name that sent nothing is given none', async () => {
    const home = freshHome();
    startSession(home, ['clock manual', 'seed 7', 'games hub vault']);
    writeProfile(home, 'cy', { units: 'metric', servers: {} });
    writeProfile(home, 'bo', { units: 'imperial', servers: {} });
    writeProfile(home, 'zed', { units: 'imperial', servers: {} });
    for (const name of ['bo', 'ada', 'cy', 'bo']) logCommand(home, name, 'look', true);
    const file = join(home, 'asked.scn');

    expect((await record(home, [file])).code).toBe(0);
    expect(readFileSync(file, 'utf8').split('\n').slice(1)).toEqual(['seed 7', 'games hub vault', 'units bo imperial', 'units cy metric', 'bo> look', 'ada> look', 'cy> look', 'bo> look', '']);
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
