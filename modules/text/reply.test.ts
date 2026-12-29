import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hall, world } from '../../tests/support/in-process';

/** A world that serves the hub and the fixture Game poke, with ada in poke's Room; `code` is that Room's join code. */
async function poked(settings: Record<string, unknown> = {}) {
  const made = world({ games: ['hub'], fixtures: ['poke'], settings });
  const entered = await made.threshold('do', '--as', 'ada', 'enter poke');
  const code = / poke ([A-Z]{4}) /.exec(hall(entered))?.[1] ?? '';
  return { ...made, code };
}

const scores = (lines: string[]) => lines.filter((line) => /score \d+ → \d+/.test(line));

describe('do with several commands: each is sent in order, and one reply says what they did', () => {
  it('enter poke, poke, poke: two score lines, the last line is the command list, and 15 lines or fewer', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['poke'] });
    const reply = await threshold('do', '--as', 'ada', 'enter poke', 'poke', 'poke');
    expect(reply.code).toBe(0);
    expect(scores(reply.lines)).toEqual(['score 0 → 1', 'score 1 → 2']);
    expect(reply.lines.at(-1)).toMatch(/^commands: /);
    expect(reply.lines.filter((line) => line.startsWith('commands:'))).toHaveLength(1);
    expect(reply.lines.length).toBeLessThanOrEqual(15);
  });

  it('stops at the first refusal: what came before it happened, what comes after is never sent, and the exit code is 1', async () => {
    const { threshold } = await poked();
    const reply = await threshold('do', '--as', 'ada', 'poke', 'overspend', 'poke');
    expect(reply.code).toBe(1);
    expect(scores(reply.lines)).toEqual(['score 0 → 1']);
    expect(reply.lines.join('\n')).toContain('No coins left');
    expect((await threshold('look', '--as', 'ada')).lines.join('\n')).toMatch(/\bscore 1\b/);
  });
});

describe('do prints the blocks that differ from what its profile last printed, and no others', () => {
  it('a poke changes the status block and not the hall: the status is printed and the hall is not', async () => {
    const { threshold } = await poked();
    const reply = await threshold('do', '--as', 'ada', 'poke');
    expect(reply.lines.join('\n')).toMatch(/\bcoins 1 · score 1\b/);
    expect(hall(reply)).toBe('');
  });

  it('a command that changes nothing prints the command list alone', async () => {
    const { threshold } = await poked();
    const reply = await threshold('do', '--as', 'ada', 'look');
    expect(reply.code).toBe(0);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toMatch(/^commands: /);
  });

  it('each name has its own profile: what ada was printed is still new to bo', async () => {
    const { threshold, code } = await poked();
    const reply = await threshold('do', '--as', 'bo', `enter ${code}`);
    expect(hall(reply)).toContain('bo (you)');
  });

  it('look prints the whole view however often, and do after it prints no block again', async () => {
    const { threshold } = await poked();
    expect(hall(await threshold('look', '--as', 'ada'))).toContain('ada (you)');
    expect(hall(await threshold('look', '--as', 'ada'))).toContain('ada (you)');
    expect(hall(await threshold('do', '--as', 'ada', 'look'))).toBe('');
  });

  it('-v adds the whole view: the hall is printed though it did not change', async () => {
    const { threshold } = await poked();
    const reply = await threshold('do', '--as', 'ada', '-v', 'poke');
    expect(reply.lines).toContain('score 0 → 1');
    expect(hall(reply)).toContain('ada (you)');
    expect(reply.lines.at(-1)).toMatch(/^commands: /);
  });
});

describe('the backlog: what a traveler was not connected for is printed first by their next command', () => {
  it('bo is in the Room when ada pokes: bo’s next do begins since you last looked: and names ada’s score 2 → 3', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'ada', 'poke', 'poke');
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'poke');

    const reply = await threshold('do', '--as', 'bo', 'look');
    expect(reply.code).toBe(0);
    expect(reply.lines[0]).toMatch(/^since you last looked:/);
    expect(reply.lines.join('\n')).toContain('ada: score 2 → 3');
    expect(reply.lines.join('\n')).not.toContain('score 1 → 2');
    expect(reply.lines.at(-1)).toMatch(/^commands: /);
  });

  it('is printed once: the command after it has no backlog', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'poke');
    await threshold('do', '--as', 'bo', 'look');
    expect((await threshold('do', '--as', 'bo', 'look')).lines.join('\n')).not.toContain('since you last looked');
  });

  it('several events are one line each under the heading, in the order they happened', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'poke', 'poke');
    const reply = await threshold('look', '--as', 'bo');
    expect(reply.lines[0]).toMatch(/^since you last looked:/);
    expect(scores(reply.lines).map((line) => line.trim())).toEqual(['ada: score 0 → 1', 'ada: score 1 → 2']);
  });

  it('holds nothing of a Room the traveler is not in: who stayed in the hub is told nothing of a poke', async () => {
    const { threshold } = await poked();
    await threshold('do', '--as', 'cy', 'look');
    await threshold('do', '--as', 'ada', 'poke');
    const reply = await threshold('do', '--as', 'cy', 'look');
    expect(reply.lines.join('\n')).not.toContain('since you last looked');
    expect(reply.lines.join('\n')).not.toContain('score');
  });

  it('holds nothing the traveler did themselves: ada’s own poke is printed by the call that made it, and not again', async () => {
    const { threshold } = await poked();
    await threshold('do', '--as', 'ada', 'poke');
    expect((await threshold('do', '--as', 'ada', 'look')).lines.join('\n')).not.toContain('score 0 → 1');
  });

  it('keeps the last backlogSize events: with a backlog of 2, the first of three pokes is gone', async () => {
    const { threshold, code } = await poked({ backlogSize: 2 });
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'poke', 'poke', 'poke');
    const reply = await threshold('do', '--as', 'bo', 'look');
    expect(scores(reply.lines).map((line) => line.trim())).toEqual(['ada: score 1 → 2', 'ada: score 2 → 3']);
  });
});

describe('a typed line is matched through shared/commands, and a refusal names the nearest valid word', () => {
  it('pkoe: did you mean poke?, in one line that ends with the commands, exit code 1, and nothing happened', async () => {
    const { threshold } = await poked();
    const reply = await threshold('do', '--as', 'ada', 'pkoe');
    expect(reply.code).toBe(1);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('did you mean poke?');
    expect(reply.lines[0]).toContain('commands: ');
    expect((await threshold('look', '--as', 'ada')).lines.join('\n')).not.toMatch(/\bscore\b/);
  });

  it('a door is taken by a prefix of its name, whatever the case: enter POK enters poke', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['poke'] });
    const reply = await threshold('do', '--as', 'ada', 'enter POK');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain(' poke ');
  });
});

describe('--json prints the wire messages, one per line', () => {
  it('a poke: every line is one message with its type — the event, the view, the commands, and last the done', async () => {
    const { threshold } = await poked();
    const reply = await threshold('do', '--as', 'ada', '--json', 'poke');
    expect(reply.code).toBe(0);
    const messages = reply.lines.map((line) => JSON.parse(line) as { type: string; kind?: string; accepted?: boolean; data?: { from?: number; to?: number } });
    expect(messages.map(({ type }) => type)).toEqual(['event', 'view', 'commands', 'done']);
    expect(messages[0]).toMatchObject({ kind: 'add', data: { from: 0, to: 1 } });
    expect(messages.at(-1)?.accepted).toBe(true);
  });

  it('a refused act: the done says it was not accepted, and the exit code is 1', async () => {
    const { threshold } = await poked();
    const reply = await threshold('do', '--as', 'ada', '--json', 'overspend');
    expect(reply.code).toBe(1);
    expect(JSON.parse(reply.lines.at(-1) ?? '{}')).toMatchObject({ type: 'done', accepted: false, reason: { kind: 'effect' } });
  });
});

describe('wait holds the socket until what it waits for happens, or its timeout runs out', () => {
  it('nothing happens: exit code 3 once the timeout is over, and the last line says what is possible', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'bo', `enter ${code}`);
    const reply = await threshold('wait', '--as', 'bo', '--for', 'change', '--timeout', '0.1s');
    expect(reply.code).toBe(3);
    expect(reply.lines.at(-1)).toContain('commands: ');
  });

  it('ada pokes while bo waits: the wait ends at once with exit code 0 and prints the event', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'bo', `enter ${code}`);
    const waiting = threshold('wait', '--as', 'bo', '--for', 'change', '--timeout', '20s');
    await threshold('do', '--as', 'ada', 'poke');
    const reply = await waiting;
    expect(reply.code).toBe(0);
    expect(reply.lines).toContain('ada: score 0 → 1');
    expect(reply.lines.at(-1)).toMatch(/^commands: /);
  });

  it('what a waiting traveler was shown is not in their backlog afterwards', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'bo', `enter ${code}`);
    const waiting = threshold('wait', '--as', 'bo', '--timeout', '20s');
    await threshold('do', '--as', 'ada', 'poke');
    await waiting;
    expect((await threshold('do', '--as', 'bo', 'look')).lines.join('\n')).not.toContain('score');
  });

  it('--timeout 0s prints the backlog and returns: 0 where the backlog holds what is waited for, 3 where it does not', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'poke');

    const first = await threshold('wait', '--as', 'bo', '--timeout', '0s');
    expect(first.code).toBe(0);
    expect(first.lines.join('\n')).toContain('ada: score 0 → 1');

    const second = await threshold('wait', '--as', 'bo', '--timeout', '0s');
    expect(second.code).toBe(3);
    expect(second.lines.join('\n')).not.toContain('score');
  });

  it('waits for the kind it is told: a poke is a change and no resolve', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'poke');
    const reply = await threshold('wait', '--as', 'bo', '--for', 'resolve', '--timeout', '0s');
    expect(reply.code).toBe(3);
    expect(reply.lines.join('\n')).toContain('ada: score 0 → 1');
  });

  it('a word it cannot wait for, or a timeout that is no duration, is a usage error: exit code 2', async () => {
    const { threshold } = await poked();
    expect((await threshold('wait', '--as', 'ada', '--for', 'luck')).code).toBe(2);
    expect((await threshold('wait', '--as', 'ada', '--timeout', 'soon')).code).toBe(2);
  });
});

describe('session.log: every command a traveler sends is one line of it', () => {
  it('holds each command in the order sent, by whom, and whether it was accepted or refused', async () => {
    const { threshold, home } = world({ games: ['hub'], fixtures: ['poke'] });
    await threshold('do', '--as', 'ada', 'enter poke', 'poke');
    await threshold('do', '--as', 'bo', 'look');
    await threshold('do', '--as', 'ada', 'pkoe');
    await threshold('look', '--as', 'ada');
    expect(readFileSync(join(home, 'session.log'), 'utf8').split('\n')).toEqual(['ada> enter poke', 'ada> poke', 'bo> look', 'ada! pkoe', '']);
  });
});
