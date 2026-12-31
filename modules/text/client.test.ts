import { spawnSync } from 'node:child_process';
import { chmodSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { freshHome, hall, world } from '../../tests/support/in-process';

describe('the text client, one command a call, against a server in the same process', () => {
  it('the first use of a name joins the hub: the hall names that traveler, the last line is the command list, and the exit code is 0', async () => {
    const { threshold } = world();
    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('ada');
    expect(reply.lines.at(-1)).toMatch(/^commands: /);
  });

  it('a second name joins the same hall, which then names both; the first reply named only the first', async () => {
    const { threshold } = world();
    const first = await threshold('do', '--as', 'ada', 'look');
    const second = await threshold('do', '--as', 'bo', 'look');
    expect(hall(first)).not.toContain('bo');
    expect(hall(second)).toContain('ada');
    expect(hall(second)).toContain('bo');
  });

  it('marks the viewer as you, and nobody else', async () => {
    const { threshold } = world();
    await threshold('do', '--as', 'ada', 'look');
    const reply = await threshold('do', '--as', 'bo', 'look');
    expect(hall(reply)).toContain('bo (you)');
    expect(hall(reply)).not.toContain('ada (you)');
  });

  it('a name used twice is one traveler: its profile holds the session, and the hall names it once', async () => {
    const { threshold } = world();
    await threshold('do', '--as', 'ada', 'look');
    const again = await threshold('look', '--as', 'ada');
    expect(again.code).toBe(0);
    expect(hall(again).split('ada')).toHaveLength(2);
  });

  it('the hub offers look, and door and enter with what to enter', async () => {
    const { threshold } = world();
    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.lines.at(-1)).toMatch(/^commands: look · inventory · mailbox · door <[^>]+> · enter <[^>]+> \[<watch\|confirm>\]$/);
  });

  it('a word that is no command here is refused in one line that names it and says what is possible, and the exit code is 1', async () => {
    const { threshold } = world();
    const reply = await threshold('do', '--as', 'ada', 'dance');
    expect(reply.code).toBe(1);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('dance');
    expect(reply.lines[0]).toContain('commands: look');
  });

  it('a word after a command that takes none is refused, and the exit code is 1', async () => {
    const { threshold } = world();
    const reply = await threshold('do', '--as', 'ada', 'look north');
    expect(reply.code).toBe(1);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('north');
  });

  it('look prints the hall and the command list, and the exit code is 0', async () => {
    const { threshold } = world();
    const reply = await threshold('look', '--as', 'ada');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('ada');
    expect(reply.lines.at(-1)).toMatch(/^commands: look · inventory · mailbox · door <[^>]+> · enter <[^>]+> \[<watch\|confirm>\]$/);
  });

  it('do with no command, or with a name that cannot be a file name, is a usage error: exit code 2', async () => {
    const { threshold } = world();
    expect((await threshold('do', '--as', 'ada')).code).toBe(2);
    expect((await threshold('do', '--as', '../ada', 'look')).code).toBe(2);
    expect((await threshold('do', '--at', 'ada', 'look')).code).toBe(2);
  });

  it('a name that another session holds is refused in a line that names it, and the exit code is 2', async () => {
    const { threshold, clientOf } = world();
    await threshold('do', '--as', 'ada', 'look');
    const reply = await clientOf(freshHome())('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('ada');
  });

  it('a server that has forgotten a session takes its holder as a new traveler', async () => {
    const before = world();
    await before.threshold('do', '--as', 'ada', 'look');
    const after = world({ home: before.home, url: before.url });
    const reply = await after.threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('ada');
  });

  it('a session presented with the wrong secret is refused, and the exit code is 2', async () => {
    const { threshold, home } = world();
    await threshold('do', '--as', 'ada', 'look');
    const file = join(home, 'ada.json');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/"secret":"[^"]*"/, '"secret":"guessed"'));
    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
  });
});

describe('a call that fails inside the text client: one line, exit code 2, and nobody joined', () => {
  it('a name as long as a file name can hold joins, and one letter longer is a usage error', async () => {
    const { threshold } = world();
    expect((await threshold('do', '--as', 'a'.repeat(250), 'look')).code).toBe(0);

    const longer = await threshold('do', '--as', 'a'.repeat(251), 'look');
    expect(longer.code).toBe(2);
    expect(longer.lines).toHaveLength(1);
    expect(longer.lines[0]).toMatch(/^usage: /);
  });

  it('a profile that holds something other than a profile is named by its file, and its name joins nobody', async () => {
    const { threshold, home } = world();
    writeFileSync(join(home, 'ada.json'), '{}');

    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain(join(home, 'ada.json'));
    expect(hall(await threshold('look', '--as', 'bo'))).not.toContain('ada');
  });

  it('a name whose profile cannot be written joins nobody: the profile is written before the server is asked for a session', async () => {
    const { threshold, home } = world();
    symlinkSync(join(home, 'no-such-folder', 'cy.json'), join(home, 'cy.json'));

    const reply = await threshold('do', '--as', 'cy', 'look');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
    expect(hall(await threshold('look', '--as', 'bo'))).not.toContain('cy');
  });

  it('an address in server.addr that is not one is named by its file', async () => {
    const { threshold, home } = world();
    writeFileSync(join(home, 'server.addr'), 'ws://127.0.0.1:1');

    const reply = await threshold('down');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain(join(home, 'server.addr'));
  });

  it('is counted by usage like any other call', async () => {
    const { threshold, home } = world();
    writeFileSync(join(home, 'ada.json'), '');
    await threshold('do', '--as', 'ada', 'look');
    expect((await threshold('usage')).lines[0]).toContain('do×1');
  });

  it('a later call of a name on the same server writes nothing: it is that traveler from a profile that cannot be written', async () => {
    const { threshold, home } = world();
    await threshold('do', '--as', 'ada', 'look');
    chmodSync(join(home, 'ada.json'), 0o400);

    const again = await threshold('look', '--as', 'ada');
    expect(again.code).toBe(0);
    expect(hall(again).split('ada')).toHaveLength(2);
  });
});

describe('down, where the address of a home is taken by something else and its pid is no process', () => {
  it('says that its server was already gone, with exit code 2, and signals nothing', async () => {
    const { threshold, home } = world();
    const other = createServer().listen(0, '127.0.0.1');
    await new Promise((listening) => other.once('listening', listening));
    const gone = spawnSync(process.execPath, ['-e', '']).pid;
    writeFileSync(join(home, 'server.addr'), JSON.stringify({ url: `ws://127.0.0.1:${(other.address() as AddressInfo).port}`, pid: gone }));

    try {
      const reply = await threshold('down');
      expect(reply.code).toBe(2);
      expect(reply.lines).toHaveLength(1);
      expect(reply.lines[0]).toContain(`pid ${gone}`);
    } finally {
      other.close();
    }
  });
});

describe('what a server was started with, as a traveler meets it', () => {
  const code = (line: string) => /hub ([A-Z]{4})\b/.exec(line)?.[1];

  it('the same seed gives the hub the same join code, and another seed another', async () => {
    const one = hall(await world({ seed: 7 }).threshold('look', '--as', 'ada'));
    const same = hall(await world({ seed: 7 }).threshold('look', '--as', 'ada'));
    const other = hall(await world({ seed: 8 }).threshold('look', '--as', 'ada'));
    expect(code(one)).toMatch(/^[A-Z]{4}$/);
    expect(code(same)).toBe(code(one));
    expect(code(other)).not.toBe(code(one));
  });

  it('the hall is told the Realm name its Room reads up the tree: the default, or what the settings say', async () => {
    const plain = hall(await world().threshold('look', '--as', 'ada'));
    const named = hall(await world({ settings: { realmName: 'Attic' } }).threshold('look', '--as', 'ada'));
    expect(plain).toContain('LAN');
    expect(named).toContain('Attic');
    expect(named).not.toContain('LAN');
  });
});

describe('threshold usage', () => {
  it('prints one line that counts each subcommand used in this home, its refusals, and the median lines a call printed', async () => {
    const { threshold } = world();
    await threshold('do', '--as', 'ada', 'look');
    await threshold('do', '--as', 'ada', 'look');
    await threshold('do', '--as', 'ada', 'dance');
    await threshold('look', '--as', 'ada');
    const reply = await threshold('usage');
    expect(reply.code).toBe(0);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toBe('used: do×3 (1 refused) · look×1 · median 2.5 lines');
  });

  it('says none in a home where nothing was called', async () => {
    const reply = await world().threshold('usage');
    expect(reply.lines).toEqual(['used: none']);
  });
});
