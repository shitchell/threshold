import { readFileSync, writeFileSync } from 'node:fs';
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
    const again = await threshold('do', '--as', 'ada', 'look');
    expect(again.code).toBe(0);
    expect(hall(again).split('ada')).toHaveLength(2);
  });

  it('the hub offers one command, look', async () => {
    const { threshold } = world();
    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.lines.at(-1)).toBe('commands: look');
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
    expect(reply.lines.at(-1)).toBe('commands: look');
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
    const after = world({ home: before.home });
    const reply = await after.threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('ada');
  });

  it('a session presented with the wrong secret is refused, and the exit code is 2', async () => {
    const { threshold, home } = world();
    await threshold('do', '--as', 'ada', 'look');
    const file = join(home, 'ada.json');
    const profile = JSON.parse(readFileSync(file, 'utf8')) as { session: { id: string; secret: string } };
    writeFileSync(file, JSON.stringify({ session: { id: profile.session.id, secret: 'guessed' } }));
    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(2);
    expect(reply.lines).toHaveLength(1);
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
    expect(reply.lines[0]).toBe('used: do×3 (1 refused) · look×1 · median 2 lines');
  });

  it('says none in a home where nothing was called', async () => {
    const reply = await world().threshold('usage');
    expect(reply.lines).toEqual(['used: none']);
  });
});
