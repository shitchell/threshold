import { spawnSync } from 'node:child_process';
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

function call(home: string, args: string[]): Reply {
  const reply = spawnSync(threshold, args, { encoding: 'utf8', env: { ...process.env, THRESHOLD_HOME: home } });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(reply.lines.join('\n'))?.[1] ?? '';
const commandsOf = (reply: Reply) => (reply.lines.at(-1) ?? '').replace(/^.*commands: /, '').split(' · ');
const text = (reply: Reply) => reply.lines.join('\n');
/** How many server notices a reply counts: the number on its line, and 0 where it has no such line. */
const noticesOf = (reply: Reply) => Number(/^(\d+) server notices?$/m.exec(reply.lines.join('\n'))?.[1] ?? 0);

describe('follow-ons, triggers and the effects that end and ask, through real processes and a real socket: up --seed 7 --games hub --fixtures chain', () => {
  const home = mkdtempSync(join(tmpdir(), 'threshold-'));
  const got = {} as Record<'ping' | 'before' | 'loop' | 'failed' | 'looked' | 'log' | 'dare' | 'yes' | 'crash' | 'bob' | 'finish' | 'room' | 'left' | 'ended', Reply>;
  let code = '';

  beforeAll(() => {
    const ada = (...commands: string[]) => call(home, ['do', '--as', 'ada', ...commands]);
    call(home, ['up', '--seed', '7', '--games', 'hub', '--fixtures', 'chain']);
    code = codeOf(ada('enter chain confirm'));
    got.ping = ada('ping');
    got.before = call(home, ['look', '--as', 'ada']);
    got.loop = ada('loop');
    got.failed = call(home, ['inspect', 'log', code, '--failed']);
    got.looked = call(home, ['look', '--as', 'ada']);
    for (let poke = 0; poke < 4; poke += 1) ada('poke');
    got.log = call(home, ['inspect', 'log', code]);
    got.dare = ada('dare');
    got.yes = ada('yes');
    got.crash = ada('crash');
    got.bob = call(home, ['do', '--as', 'bob', `enter ${code} confirm`, 'leave']);
    got.finish = ada('finish');
    got.room = call(home, ['inspect', 'room', code]);
    got.left = ada('leave');
    got.ended = call(home, ['inspect', 'room', code]);
  }, 240_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it("do --as ada ping: ping's line, then the follow-on's line, in that order, exit code 0", () => {
    expect(got.ping.code).toBe(0);
    expect(got.ping.lines.indexOf('ping from ada')).toBeGreaterThanOrEqual(0);
    expect(got.ping.lines.indexOf('pong to ada')).toBeGreaterThan(got.ping.lines.indexOf('ping from ada'));
  });

  it('do --as ada loop; echo $?: told nothing happened, and the exit code is 1', () => {
    expect(got.loop.code).toBe(1);
    expect(text(got.loop)).toContain('Nothing happened');
  });

  it('inspect log <code> --failed: the whole unit of loop undone at the budget of 1000 follow-ons', () => {
    expect(got.failed.code).toBe(0);
    expect(text(got.failed)).toMatch(/ada loop → refused: runaway/);
    expect(text(got.failed)).toMatch(/whole unit undone .* 1000 follow-ons/);
  });

  it('a later look shows the same state — no score, the one coin — with one line counting one server notice more than before', () => {
    expect(got.looked.code).toBe(0);
    expect(got.looked.lines).toContain('coins 1');
    expect(got.looked.lines.filter((line) => !/server notice/.test(line))).toEqual(got.before.lines.filter((line) => !/server notice/.test(line)));
    expect(noticesOf(got.looked)).toBe(noticesOf(got.before) + 1);
  });

  it('four pokes: inspect log <code> shows win raised exactly once, under the poke that brought the score to 3, and not under the fourth', () => {
    const raised = got.log.lines.flatMap((line, at) => (/raise win/.test(line) ? [at] : []));
    const pokes = got.log.lines.flatMap((line, at) => (/ada poke → accepted/.test(line) ? [at] : []));
    expect(raised).toHaveLength(1);
    expect(pokes).toHaveLength(4);
    expect(raised[0]).toBeGreaterThan(pokes[2] as number);
    expect(raised[0]).toBeLessThan(pokes[3] as number);
  });

  it("do --as ada dare: the question's lines, and the command list offers yes and no", () => {
    expect(got.dare.code).toBe(0);
    expect(got.dare.lines).toEqual(expect.arrayContaining(['Jump the gap?', 'It is a long way down.']));
    expect(commandsOf(got.dare)).toEqual(expect.arrayContaining(['yes', 'no']));
  });

  it("do --as ada yes: the line of the question's yes effects, and neither command is listed any more", () => {
    expect(got.yes.code).toBe(0);
    expect(got.yes.lines).toContain('ada jumps.');
    expect(commandsOf(got.yes)).not.toContain('yes');
    expect(commandsOf(got.yes)).not.toContain('no');
  });

  it("a follow-on whose rule throws ends no server: ada is told, exit code 0, and bob's next calls are answered", () => {
    expect(got.crash.code).toBe(0);
    expect(got.crash.lines).toContain('ada lights the fuse.');
    expect(text(got.crash)).toContain('the fuse was wet');
    expect(got.bob.code).toBe(0);
  });

  it('do --as ada finish: RESOLVED — … with its because; inspect room <code> says resolved', () => {
    expect(got.finish.code).toBe(0);
    expect(got.finish.lines).toContain('RESOLVED — ada wins. The chain is whole.');
    expect(text(got.room)).toContain('· resolved ·');
  });

  it('after that finish, leave empties the Room and it is gone; inspect room <code> still prints the outcome, read from the list of ended Rooms', () => {
    expect(got.left.code).toBe(0);
    expect(got.ended.code).toBe(0);
    expect(text(got.ended)).toMatch(new RegExp(`^${code} chain · .*resolved · ended`, 'm'));
    expect(text(got.ended)).toContain('RESOLVED — ada wins. The chain is whole.');
  });
});
