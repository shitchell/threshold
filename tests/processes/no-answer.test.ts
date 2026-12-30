import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { writeStarted } from '../../modules/text/files';
import { freshHome } from '../support/in-process';

const root = fileURLToPath(new URL('../..', import.meta.url));
const threshold = join(root, 'bin/threshold');

/** The setting `answerDeadline` at one second, set as the environment of a call sets it. */
const SHORT = { THRESH_ANSWER_DEADLINE: '1s' };

/** How long a call gets, in milliseconds, before it counts as one that never ends: it is killed, and has no exit code. */
const BOUND = 20_000;

interface Reply {
  code: number | null;
  lines: string[];
  /** How long the process took to end. */
  ms: number;
}

/**
 * One call of the text client as a process of its own, from `home`: ended by force at the bound, or at `bound`. The
 * deadline is at one second, or as the environment `env` and the folder `cwd` the call is made in say.
 */
function call(home: string, args: string[], { env = SHORT, cwd = root, bound = BOUND }: { env?: Record<string, string>; cwd?: string; bound?: number } = {}): Promise<Reply> {
  return new Promise((resolve) => {
    const began = Date.now();
    const { THRESH_ANSWER_DEADLINE: _set, ...given } = process.env;
    const child = spawn(threshold, args, { cwd, env: { ...given, ...env, THRESHOLD_HOME: home }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    let printed = '';
    child.stdout.setEncoding('utf8').on('data', (text: string) => (printed += text));
    child.stderr.setEncoding('utf8').on('data', (text: string) => (printed += text));
    const never = setTimeout(() => process.kill(-(child.pid ?? 0), 'SIGKILL'), bound);
    child.on('close', (code) => {
      clearTimeout(never);
      resolve({ code, lines: printed.split('\n').filter((line) => line !== ''), ms: Date.now() - began });
    });
  });
}

const stands: ChildProcess[] = [];

/** Starts the stand-in of `tests/support/silent.ts` that falls silent as `how` says: a home in which it is the server that is up. */
async function silent(how: 'tcp' | 'ws' | 'welcome' | 'event'): Promise<string> {
  const stand = spawn(process.execPath, ['--import', 'tsx', join(root, 'tests/support/silent.ts'), how], { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] });
  stands.push(stand);
  const port = await new Promise<string>((resolve, reject) => {
    stand.stdout.setEncoding('utf8').once('data', (text: string) => resolve(text.trim()));
    stand.once('exit', () => reject(new Error(`the stand-in ${how} did not start`)));
  });
  const home = freshHome();
  writeStarted(home, { url: `ws://127.0.0.1:${port}`, pid: stand.pid ?? 0 });
  return home;
}

afterAll(() => {
  for (const stand of stands) stand.kill('SIGKILL');
});

/** It gave up: one line that says no answer came and names the deadline, exit code 2, and the process ended by itself. */
function gaveUp(reply: Reply | undefined, deadline = '1s'): void {
  expect(reply?.lines).toEqual([expect.stringContaining('No answer')]);
  expect(reply?.lines[0]).toContain(`within ${deadline}`);
  expect(reply?.code).toBe(2);
  expect(reply?.ms).toBeLessThan(BOUND);
}

describe('a one-shot call, as a real process with answerDeadline at 1s, to a server that took the connection and stays silent', () => {
  const got: Record<string, Reply> = {};

  beforeAll(async () => {
    const [taken, stopping, unopened, welcomed, owed] = await Promise.all([silent('ws'), silent('ws'), silent('tcp'), silent('welcome'), silent('event')]);
    const folder = mkdtempSync(join(tmpdir(), 'threshold-realm-'));
    writeFileSync(join(folder, 'threshold.config.ts'), "export default { settings: { answerDeadline: '1s' } };\n");
    const calls: Record<string, Promise<Reply>> = {
      do: call(taken, ['do', '--as', 'ada', 'look']),
      look: call(taken, ['look', '--as', 'bo']),
      wait: call(taken, ['wait', '--as', 'cy', '--timeout', '0s']),
      down: call(stopping, ['down']),
      inspect: call(taken, ['inspect', 'room']),
      unopened: call(unopened, ['do', '--as', 'ada', 'look']),
      welcomed: call(welcomed, ['do', '--as', 'ada', 'look']),
      owed: call(owed, ['wait', '--as', 'ada', '--timeout', '0s']),
      written: call(taken, ['do', '--as', 'dee', 'look'], { env: {}, cwd: folder }),
      overWritten: call(taken, ['do', '--as', 'eve', 'look'], { env: { THRESH_ANSWER_DEADLINE: '2s' }, cwd: folder }),
      noTime: call(taken, ['do', '--as', 'fay', 'look'], { env: { THRESH_ANSWER_DEADLINE: 'soon' } }),
      nothing: call(taken, ['do', '--as', 'gil', 'look'], { env: { THRESH_ANSWER_DEADLINE: '0s' } }),
    };
    for (const [name, reply] of Object.entries(calls)) got[name] = await reply;
  }, 4 * BOUND);

  it.each(['do', 'look', 'wait', 'down'])('%s gives up: one line that says no answer came within 1s, exit code 2, and its process ends', (name) => {
    gaveUp(got[name]);
  });

  it('do gives up the same way where the socket was taken and the WebSocket never opened', () => {
    gaveUp(got.unopened);
  });

  it('do gives up the same way where it was welcomed and the done of its first request never comes', () => {
    gaveUp(got.welcomed);
  });

  it('wait gives up the same way where what it waits for is in its backlog and the command list after it never comes', () => {
    gaveUp(got.owed);
  });

  it('inspect, a question to the dev channel, gives up the same way', () => {
    gaveUp(got.inspect);
  });

  it('do reads the deadline in the threshold.config.ts of the folder it is called in, where its environment sets none', () => {
    gaveUp(got.written);
  });

  it('do takes the deadline its environment sets over the one that file sets', () => {
    gaveUp(got.overWritten, '2s');
  });

  it.each(['noTime', 'nothing'])('do is not made with a deadline that is no time above nothing (%s): one usage line that names THRESH_ANSWER_DEADLINE, exit code 2', (name) => {
    expect(got[name]?.lines).toEqual([expect.stringMatching(/^usage: THRESH_ANSWER_DEADLINE needs a duration/)]);
    expect(got[name]?.code).toBe(2);
  });

});

describe('the same calls, under the same deadline of 1s, to a real server', () => {
  const home = freshHome();
  const got: Record<string, Reply> = {};

  beforeAll(async () => {
    got.up = await call(home, ['up', '--seed', '7'], { bound: 6 * BOUND });
    // Each traveler's first call is made with the deadline nowhere set, so that the calls under one second reach a server that has answered that traveler before.
    got.unset = await call(home, ['do', '--as', 'ada', 'look'], { env: {} });
    await call(home, ['look', '--as', 'bo'], { env: {} });
    got.do = await call(home, ['do', '--as', 'ada', 'look']);
    got.look = await call(home, ['look', '--as', 'bo']);
    got.wait = await call(home, ['wait', '--as', 'bo', '--timeout', '3s']);
    got.inspect = await call(home, ['inspect', 'room']);
    got.down = await call(home, ['down']);
  }, 12 * BOUND);

  it('do is answered: the view, its last line the commands, exit code 0', () => {
    expect(got.do?.lines.at(-1)).toMatch(/^commands: /);
    expect(got.do?.code).toBe(0);
  });

  it('look is answered: its last line the commands, exit code 0', () => {
    expect(got.look?.lines.at(-1)).toMatch(/^commands: /);
    expect(got.look?.code).toBe(0);
  });

  it('wait holds for the 3s it was asked to, which the deadline does not cut short, and ends as before: No change, exit code 3', () => {
    expect(got.wait?.lines.join('\n')).toContain('No change in 3s');
    expect(got.wait?.code).toBe(3);
    expect(got.wait?.ms).toBeGreaterThanOrEqual(3000);
  });

  it('inspect is answered: exit code 0', () => {
    expect(got.inspect?.code).toBe(0);
  });

  it('do with the deadline nowhere set, so 30s, is answered and its process ends well inside those 30s: no wait for an answer outlives the answer', () => {
    expect(got.unset?.code).toBe(0);
    expect(got.unset?.ms).toBeLessThan(BOUND);
  });

  it('down stops the server: one line that names its address, exit code 0', () => {
    expect(got.down?.lines).toEqual([expect.stringMatching(/^down ws:/)]);
    expect(got.down?.code).toBe(0);
  });

  it('prints nothing about the deadline where the answer came', () => {
    expect(Object.values(got).flatMap((reply) => reply.lines).filter((line) => /No answer|deadline/i.test(line))).toEqual([]);
  });
});
