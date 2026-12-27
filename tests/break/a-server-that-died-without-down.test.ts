import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, type Io } from '../../modules/text';
import { open } from '../../modules/text/socket';
import { freshHome, type Reply } from '../support/in-process';

const alive = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};

/** The text client of one home over real sockets: what `bin/threshold` runs, in this process. */
function clientOf(home: string) {
  return async (...args: string[]): Promise<Reply> => {
    const lines: string[] = [];
    const print = (text: string) => void lines.push(...text.split('\n'));
    const io: Io = { out: print, err: print, home, url: undefined, open };
    const [name = '', ...rest] = args;
    return { code: await call(name, rest, io), lines };
  };
}

/**
 * A server that is killed, or whose machine restarts, leaves the address `up` wrote in its home. The pid in it is
 * then nobody's, and later it is some other process's.
 */
describe('a server that died without `down`, its address still in its home', () => {
  const home = freshHome();
  const threshold = clientOf(home);
  let server = 0;
  let bystander: ChildProcess | undefined;

  beforeAll(async () => {
    const up = await threshold('up', '--seed', '7');
    server = Number(/ · pid (\d+) · /.exec(up.lines[0] ?? '')?.[1]);
    process.kill(server, 'SIGKILL');
    while (alive(server)) await new Promise((step) => setTimeout(step, 20));
  }, 30_000);

  afterAll(() => {
    bystander?.kill('SIGKILL');
  });

  it('the next command is a connection error in one line, with exit code 2', async () => {
    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('cannot connect');
  });

  it('down does not signal the process that has the pid now, which is not its server', async () => {
    bystander = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' });
    const file = join(home, 'server.addr');
    const onFile = JSON.parse(readFileSync(file, 'utf8')) as { pid: number };
    writeFileSync(file, JSON.stringify({ ...onFile, pid: bystander.pid }));

    await threshold('down');
    expect(bystander.signalCode).toBeNull();
    expect(bystander.exitCode).toBeNull();
  });
});
