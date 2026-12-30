import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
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

const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(reply.lines.join('\n'))?.[1] ?? '';

describe('the truth tools, through real processes and a real socket: up --seed 7 --clock manual --fixtures poke, and ada has done poke, then overspend', () => {
  const home = folder();
  const got = {} as Record<'last' | 'room' | 'failed' | 'advanced' | 'again' | 'looked' | 'diagnostics', Reply>;
  let code = '';

  beforeAll(() => {
    call(home, ['up', '--seed', '7', '--clock', 'manual', '--fixtures', 'poke']);
    code = codeOf(call(home, ['do', '--as', 'ada', 'enter poke']));
    call(home, ['do', '--as', 'ada', 'poke']);
    got.last = call(home, ['inspect', 'log', code, '--last', '1']);
    call(home, ['do', '--as', 'ada', 'overspend']);
    got.room = call(home, ['inspect', 'room', code]);
    got.failed = call(home, ['inspect', 'log', code, '--failed']);
    got.advanced = call(home, ['advance', '20s']);
    got.again = call(home, ['advance', '20s']);
    got.looked = call(home, ['look', '--as', 'ada']);
    got.diagnostics = call(home, ['inspect', 'diagnostics']);
  }, 180_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it('inspect room <code>: a header <code> poke · r… · playing · … seed 7, and a line for ada that says playing and score 1, exit code 0', () => {
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect(got.room.code).toBe(0);
    expect(got.room.lines[0]).toMatch(new RegExp(`^${code} poke · r\\d+ · playing · .*seed 7$`));
    const ada = got.room.lines.find((line) => /^\s+ada\s/.test(line)) ?? '';
    expect(ada).toContain('playing');
    expect(ada).toMatch(/\bscore 1\b/);
  });

  it('inspect log <code> --failed: the refused overspend with its reason, exit code 0', () => {
    expect(got.failed.code).toBe(0);
    expect(got.failed.lines[0]).toMatch(/^r\d+~1 ada overspend → refused\b.*\bempty-budget\b/);
    expect(got.failed.lines[1]).toMatch(/add ada coins -2\s+failed\s+empty-budget\b/);
    expect(got.failed.lines.join('\n')).not.toContain('poke →');
  });

  it('inspect log <code> --last 1 on an accepted poke: … add ada score +1 … applied', () => {
    expect(got.last.code).toBe(0);
    expect(got.last.lines[0]).toMatch(/^r\d+ ada poke → accepted$/);
    expect(got.last.lines[1]).toMatch(/^\s+r\d+\.1 add ada score \+1\s+applied\b/);
  });

  it('advance 20s: one line, advanced 20s · …, exit code 0, and the clock of the server goes on from where it was', () => {
    expect(got.advanced.code).toBe(0);
    expect(got.advanced.lines).toHaveLength(1);
    expect(got.advanced.lines[0]).toMatch(/^advanced 20s · clock 20s · /);
    expect(got.again.lines[0]).toMatch(/^advanced 20s · clock 40s · /);
  });

  it('inspect diagnostics: the line that counts the server notices, which look prints too, and under it a line for the warning the hub loaded with, exit code 0', () => {
    expect(got.diagnostics.code).toBe(0);
    expect(got.diagnostics.lines[0]).toMatch(/^\d+ server notices?$/);
    expect(got.looked.lines).toContain(got.diagnostics.lines[0]);
    expect(got.diagnostics.lines.slice(1).filter((line) => line.includes('built-later') && line.includes('hub'))).toHaveLength(1);
  });

  it('none of it was a traveler or an act: ada is alone in her Room and her score is still 1', () => {
    expect(got.looked.code).toBe(0);
    expect(got.looked.lines.join('\n')).toMatch(/here: ada \(you\)$/m);
    expect(got.looked.lines.join('\n')).toMatch(/\bscore 1\b/);
  });
});

describe('a server started without --dev, through real processes and a real socket', () => {
  const home = folder();
  const got = {} as Record<'inspected' | 'log' | 'diagnostics' | 'advanced' | 'looked', Reply>;
  let server: ChildProcess | undefined;
  let pid = 0;

  beforeAll(async () => {
    const started = spawn(threshold, ['serve', '--seed', '7', '--clock', 'manual', '--fixtures', 'poke'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, THRESHOLD_HOME: home } });
    server = started;
    const said = await new Promise<string>((ready) => {
      let heard = '';
      started.stdout.setEncoding('utf8').on('data', (chunk: string) => {
        heard += chunk;
        if (heard.includes('\n')) ready(heard);
      });
      started.once('exit', () => ready(heard));
    });
    const [, url = '', itsPid = ''] = /^serving (\S+) · pid (\d+) /.exec(said) ?? [];
    pid = Number(itsPid);
    const code = codeOf(call(home, ['do', '--as', 'ada', '--url', url, 'enter poke']));
    got.inspected = call(home, ['inspect', 'room', code, '--url', url]);
    got.log = call(home, ['inspect', 'log', code, '--url', url]);
    got.diagnostics = call(home, ['inspect', 'diagnostics', '--url', url]);
    got.advanced = call(home, ['advance', '20s', '--url', url]);
    got.looked = call(home, ['look', '--as', 'ada', '--url', url]);
  }, 180_000);

  afterAll(async () => {
    if (server === undefined || server.exitCode !== null) return;
    const gone = new Promise((exited) => server?.once('exit', exited));
    if (pid > 0) process.kill(pid, 'SIGTERM');
    else server.kill('SIGTERM');
    await gone;
  }, 30_000);

  it('inspect room <code>; echo $?: refused in plain words that name --dev, and the exit code is 1', () => {
    expect(got.inspected.code).toBe(1);
    expect(got.inspected.lines).toHaveLength(1);
    expect(got.inspected.lines[0]).toContain('--dev');
    expect(got.inspected.lines[0]).not.toContain('poke');
  });

  it('inspect diagnostics is refused as inspect room is: the same one line, exit code 1', () => {
    expect(got.diagnostics).toEqual(got.inspected);
  });

  it('refuses the log and the clock in the same words, exit code 1', () => {
    expect(got.log).toEqual(got.inspected);
    expect(got.advanced).toEqual(got.inspected);
  });

  it('and still answers a traveler: ada looks, exit code 0', () => {
    expect(got.looked.code).toBe(0);
    expect(got.looked.lines.join('\n')).toContain('here: ada (you)');
  });
});

describe('a server started for development with the clock of the machine', () => {
  const home = folder();
  let advanced: Reply = { code: null, lines: [] };

  beforeAll(() => {
    call(home, ['up', '--seed', '7', '--fixtures', 'poke']);
    advanced = call(home, ['advance', '20s']);
  }, 120_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it('advance 20s is refused in words that name --clock manual, exit code 1', () => {
    expect(advanced.code).toBe(1);
    expect(advanced.lines).toHaveLength(1);
    expect(advanced.lines[0]).toContain('--clock manual');
  });
});
