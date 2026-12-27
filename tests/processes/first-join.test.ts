import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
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

function call(home: string, args: string[], cwd?: string): Reply {
  const reply = spawnSync(threshold, args, { encoding: 'utf8', cwd, env: { ...process.env, THRESHOLD_HOME: home } });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

const hall = (reply: Reply) => reply.lines.find((line) => line.includes('here:')) ?? '';
const pidOf = (up: Reply) => Number(/ · pid (\d+) · /.exec(up.lines[0] ?? '')?.[1]);
const portOf = (up: Reply) => /^up ws:\/\/127\.0\.0\.1:(\d+) /.exec(up.lines[0] ?? '')?.[1];
const alive = (pid: number) => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};

describe('first join, through real processes and a real socket', () => {
  const [home, second] = [folder(), folder()];
  const got = {} as Record<'up' | 'ada' | 'bo' | 'dance' | 'upSecond' | 'look' | 'help' | 'usage' | 'down' | 'after', Reply>;
  let aliveWhileBothUp = false;

  beforeAll(() => {
    got.up = call(home, ['up', '--seed', '7']);
    got.ada = call(home, ['do', '--as', 'ada', 'look']);
    got.bo = call(home, ['do', '--as', 'bo', 'look']);
    got.dance = call(home, ['do', '--as', 'ada', 'dance']);
    got.upSecond = call(second, ['up']);
    aliveWhileBothUp = alive(pidOf(got.up)) && alive(pidOf(got.upSecond));
    got.look = call(home, ['look', '--as', 'ada']);
    got.help = call(home, ['help']);
    got.usage = call(home, ['usage']);
    got.down = call(home, ['down']);
    got.after = call(home, ['do', '--as', 'ada', 'look']);
  }, 120_000);

  afterAll(() => {
    call(home, ['down']);
    call(second, ['down']);
  }, 30_000);

  it('up prints one line: the address, the pid, the seed it was given, and that the store is memory', () => {
    expect(got.up.code).toBe(0);
    expect(got.up.lines).toHaveLength(1);
    expect(got.up.lines[0]).toMatch(/^up ws:\/\/127\.0\.0\.1:\d+ · pid \d+ · seed 7 · /);
    expect(got.up.lines[0]).toContain('store memory (a restart forgets everything)');
  });

  it('ada joins: a hall that names her, a last line of commands, exit code 0', () => {
    expect(got.ada.code).toBe(0);
    expect(hall(got.ada)).toContain('ada');
    expect(hall(got.ada)).not.toContain('bo');
    expect(got.ada.lines.at(-1)).toMatch(/^commands: /);
  });

  it('bo joins from a second process: the hall names ada and bo', () => {
    expect(got.bo.code).toBe(0);
    expect(hall(got.bo)).toContain('ada');
    expect(hall(got.bo)).toContain('bo');
    expect(got.bo.lines.at(-1)).toMatch(/^commands: /);
  });

  it('a word that is no command is refused in one line with the reason, exit code 1', () => {
    expect(got.dance.code).toBe(1);
    expect(got.dance.lines).toHaveLength(1);
    expect(got.dance.lines[0]).toContain('dance');
  });

  it('a second home runs a second server on another port while the first runs', () => {
    expect(got.upSecond.code).toBe(0);
    expect(portOf(got.upSecond)).toMatch(/^\d+$/);
    expect(portOf(got.upSecond)).not.toBe(portOf(got.up));
    expect(pidOf(got.upSecond)).not.toBe(pidOf(got.up));
    expect(aliveWhileBothUp).toBe(true);
  });

  it('look prints the hall again, with both names', () => {
    expect(got.look.code).toBe(0);
    expect(hall(got.look)).toContain('bo');
  });

  it('help is at most 40 lines', () => {
    expect(got.help.code).toBe(0);
    expect(got.help.lines.length).toBeGreaterThan(5);
    expect(got.help.lines.length).toBeLessThanOrEqual(40);
  });

  it('usage prints the used: line of this home, from its real calls', () => {
    expect(got.usage.lines).toHaveLength(1);
    expect(got.usage.lines[0]).toMatch(/^used: do×3 \(1 refused\) · .*look×1.* · median \d+(\.5)? lines$/);
    expect(got.usage.lines[0]).toContain('up×1');
  });

  it('down stops the server: its pid is no longer alive, and the next command is a connection error with exit code 2', () => {
    expect(got.down.code).toBe(0);
    expect(alive(pidOf(got.up))).toBe(false);
    expect(got.after.code).toBe(2);
    expect(got.after.lines).toHaveLength(1);
    expect(got.after.lines[0]).toContain('connect');
  });

  it('down, with no server of this home up, says so with exit code 2', () => {
    const reply = call(folder(), ['down']);
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('no server');
  });
});

describe('a home whose server is up, or died without down', () => {
  const killed = async (pid: number) => {
    process.kill(pid, 'SIGKILL');
    while (alive(pid)) await new Promise((step) => setTimeout(step, 20));
  };

  it('a second up in a home whose server is up is refused in one line that names it, with exit code 2, and that server still answers', () => {
    const home = folder();
    try {
      const up = call(home, ['up']);
      const again = call(home, ['up']);
      expect(again.code).toBe(2);
      expect(again.lines).toHaveLength(1);
      expect(again.lines[0]).toContain(`pid ${pidOf(up)}`);
      expect(call(home, ['look', '--as', 'ada']).code).toBe(0);
    } finally {
      call(home, ['down']);
    }
  }, 60_000);

  it('down, after its server was killed, says in one line that it was already gone, with exit code 2, and forgets its address', async () => {
    const home = folder();
    await killed(pidOf(call(home, ['up'])));

    const down = call(home, ['down']);
    expect(down.code).toBe(2);
    expect(down.lines).toHaveLength(1);
    expect(down.lines[0]).toContain('already gone');
    expect(call(home, ['do', '--as', 'ada', 'look']).lines[0]).toContain('no server is up');
  }, 60_000);

  it('up, where the address is of a server that is gone and its pid is another process now, starts a server and leaves that process alone', async () => {
    const home = folder();
    const bystander = Number(spawnSync('sh', ['-c', 'sleep 60 >/dev/null 2>&1 & echo $!'], { encoding: 'utf8' }).stdout);
    try {
      await killed(pidOf(call(home, ['up'])));
      const file = join(home, 'server.addr');
      writeFileSync(file, JSON.stringify({ ...(JSON.parse(readFileSync(file, 'utf8')) as object), pid: bystander }));

      const up = call(home, ['up']);
      expect(up.code).toBe(0);
      expect(up.lines[0]).toMatch(/^up ws:/);
      expect(pidOf(up)).not.toBe(bystander);
      expect(call(home, ['down']).code).toBe(0);
      expect(alive(bystander)).toBe(true);
    } finally {
      call(home, ['down']);
      if (alive(bystander)) process.kill(bystander, 'SIGKILL');
    }
  }, 60_000);
});

describe('threshold.config.ts in the folder a server is started from', () => {
  it('names the Realm that a traveler is then told', () => {
    const [home, from] = [folder(), folder()];
    writeFileSync(join(from, 'threshold.config.ts'), `export default { settings: { realmName: 'Attic' } };\n`);
    try {
      expect(call(home, ['up'], from).code).toBe(0);
      expect(hall(call(home, ['look', '--as', 'ada']))).toContain('Attic');
    } finally {
      call(home, ['down']);
    }
  }, 60_000);

  it('stops the server from starting when it sets a name that is no setting: up says which, with exit code 2, and leaves no server', () => {
    const [home, from] = [folder(), folder()];
    writeFileSync(join(from, 'threshold.config.ts'), `export default { settings: { realName: 'Attic' } };\n`);
    const up = call(home, ['up'], from);
    expect(up.code).toBe(2);
    expect(up.lines.join(' ')).toContain('realName');
    expect(call(home, ['down']).code).toBe(2);
  }, 60_000);
});
