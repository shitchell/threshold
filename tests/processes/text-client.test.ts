import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const threshold = fileURLToPath(new URL('../../bin/threshold', import.meta.url));

interface Reply {
  code: number | null;
  lines: string[];
}

const linesOf = (text: string) => text.split('\n').filter((line) => line !== '');

function call(home: string, args: string[]): Reply {
  const reply = spawnSync(threshold, args, { encoding: 'utf8', env: { ...process.env, THRESHOLD_HOME: home } });
  return { code: reply.status, lines: linesOf(`${reply.stdout}${reply.stderr}`) };
}

/** `threshold play` as a process whose lines are typed into its pipe. */
function play(home: string, name: string) {
  const child = spawn(threshold, ['play', '--as', name], { env: { ...process.env, THRESHOLD_HOME: home } });
  let printed = '';
  const waiting = new Set<() => void>();
  child.stdout.setEncoding('utf8').on('data', (text: string) => {
    printed += text;
    for (const check of waiting) check();
  });
  const ended = new Promise<number | null>((resolve) => child.once('close', resolve));

  return {
    type: (line: string) => child.stdin.write(`${line}\n`),
    /** Resolves once a line that matches was printed; rejects when none came in time. */
    shown: (pattern: RegExp) =>
      new Promise<void>((resolve, reject) => {
        const late = setTimeout(() => reject(new Error(`play never printed ${pattern}: it printed ${JSON.stringify(printed)}`)), 60_000);
        const check = () => {
          if (!pattern.test(printed)) return;
          clearTimeout(late);
          waiting.delete(check);
          resolve();
        };
        waiting.add(check);
        check();
      }),
    /** Ends what is typed, as Ctrl-D does, and gives the exit code and every line printed. */
    end: async (): Promise<Reply> => {
      child.stdin.end();
      return { code: await ended, lines: linesOf(printed) };
    },
  };
}

describe('the text client, complete, through real processes and a real socket', () => {
  const home = mkdtempSync(join(tmpdir(), 'threshold-'));
  const got = {} as Record<'three' | 'bo' | 'typo' | 'waited' | 'json' | 'verbose' | 'played' | 'told', Reply>;

  beforeAll(async () => {
    call(home, ['up', '--seed', '7', '--fixtures', 'poke']);
    got.three = call(home, ['do', '--as', 'ada', 'enter poke', 'poke', 'poke']);
    const code = / poke ([A-Z]{4}) /.exec(got.three.lines.join('\n'))?.[1] ?? '';
    call(home, ['do', '--as', 'bo', `enter ${code}`]);
    call(home, ['do', '--as', 'ada', 'poke']);
    got.bo = call(home, ['do', '--as', 'bo', 'look']);
    got.typo = call(home, ['do', '--as', 'ada', 'pkoe']);
    got.waited = call(home, ['wait', '--as', 'bo', '--for', 'change', '--timeout', '1s']);
    got.json = call(home, ['do', '--as', 'ada', '--json', 'poke']);
    got.verbose = call(home, ['do', '--as', 'ada', '-v', 'poke']);

    const ada = play(home, 'ada');
    await ada.shown(/^commands: /m);
    ada.type('poke');
    await ada.shown(/score 5 → 6/);
    ada.type('pkoe');
    await ada.shown(/did you mean/);
    got.played = await ada.end();

    call(home, ['do', '--as', 'bo', 'look']);
    const bo = play(home, 'bo');
    await bo.shown(/^commands: /m);
    call(home, ['do', '--as', 'ada', 'poke']);
    await bo.shown(/ada: score 6 → 7/);
    got.told = await bo.end();
  }, 300_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it('do --as ada "enter poke" poke poke: two score lines, the last line starts commands:, 15 lines or fewer', () => {
    expect(got.three.code).toBe(0);
    expect(got.three.lines.filter((line) => /score \d+ → \d+/.test(line))).toEqual(['score 0 → 1', 'score 1 → 2']);
    expect(got.three.lines.at(-1)).toMatch(/^commands:/);
    expect(got.three.lines.length).toBeLessThanOrEqual(15);
  });

  it('after bo entered the Room and ada poked: do --as bo look begins since you last looked: and contains ada: score 2 → 3', () => {
    expect(got.bo.code).toBe(0);
    expect(got.bo.lines[0]).toMatch(/^since you last looked:/);
    expect(got.bo.lines.join('\n')).toContain('ada: score 2 → 3');
  });

  it('do --as ada pkoe: did you mean poke?, exit code 1', () => {
    expect(got.typo.code).toBe(1);
    expect(got.typo.lines.join('\n')).toContain('did you mean poke?');
  });

  it('wait --as bo --for change --timeout 1s, while nothing happens: exit code 3', () => {
    expect(got.waited.code).toBe(3);
    expect(got.waited.lines.join('\n')).not.toContain('score');
  });

  it('do --as ada --json poke: one wire message per line, the event of the poke among them and the done last', () => {
    expect(got.json.code).toBe(0);
    const messages = got.json.lines.map((line) => JSON.parse(line) as { type: string; kind?: string; data?: { to?: number } });
    expect(messages.map(({ type }) => type)).toEqual(['event', 'view', 'commands', 'done']);
    expect(messages[0]).toMatchObject({ kind: 'add', data: { to: 4 } });
  });

  it('do --as ada -v poke: the event, and the whole view as well — the hall, which did not change', () => {
    expect(got.verbose.code).toBe(0);
    expect(got.verbose.lines).toContain('score 4 → 5');
    expect(got.verbose.lines.join('\n')).toContain('here: ada (you) · bo');
  });

  it('play: the view first, then each typed line answered as do answers it, until what is typed ends: exit code 0', () => {
    expect(got.played.code).toBe(0);
    const hall = got.played.lines.findIndex((line) => line.includes('here: ada (you) · bo'));
    expect(hall).toBeGreaterThanOrEqual(0);
    expect(got.played.lines.indexOf('score 5 → 6')).toBeGreaterThan(hall);
    expect(got.played.lines.join('\n')).toContain('did you mean poke?');
  });

  it('play holds the socket: what ada does while bo plays is printed to bo as it happens, with nothing typed', () => {
    expect(got.told.code).toBe(0);
    expect(got.told.lines).toContain('ada: score 6 → 7');
  });

  it('a call made with no pipe to type into prints no prompt: no line of play starts with one', () => {
    expect(got.played.lines.filter((line) => line.startsWith('>'))).toEqual([]);
  });
});
