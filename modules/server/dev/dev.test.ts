import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hall, world, type Reply } from '../../../tests/support/in-process';
import { wordless } from '../../shared/words';

const text = (reply: Reply) => reply.lines.join('\n');
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(hall(reply))?.[1] ?? '';

/** A server with seed 7, a manual clock and the fixture poke, where ada has entered poke and poked once. */
async function poked() {
  const made = world({ seed: 7, fixtures: ['poke'] });
  const code = codeOf(await made.threshold('do', '--as', 'ada', 'enter poke'));
  await made.threshold('do', '--as', 'ada', 'poke');
  return { ...made, code };
}

describe('threshold inspect room: a Room as the server holds it', () => {
  it('prints a header with the code, the Game, the rev, playing and the seed, and a line for ada that says playing and score 1', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'ada', 'overspend');
    const reply = await threshold('inspect', 'room', code);
    expect(reply.code).toBe(0);
    expect(reply.lines[0]).toMatch(new RegExp(`^${code} poke · r\\d+ · playing · .*seed 7$`));
    const ada = reply.lines.find((line) => /^\s+ada\s/.test(line)) ?? '';
    expect(ada).toContain('playing');
    expect(ada).toMatch(/\bscore 1\b/);
  });

  it('follows the Room: after a second poke the rev is one more and ada’s line says score 2', async () => {
    const { threshold, code } = await poked();
    const rev = (reply: Reply) => Number(/ · r(\d+) · /.exec(reply.lines[0] ?? '')?.[1]);
    const before = await threshold('inspect', 'room', code);
    await threshold('do', '--as', 'ada', 'poke');
    const after = await threshold('inspect', 'room', code);
    expect(rev(after)).toBe(rev(before) + 1);
    expect(text(after)).toMatch(/\bada\b.*\bscore 2\b/);
  });

  it('says of a traveler who watches that they watch, and gives them no value', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'bo', `enter ${code} watch`);
    const bo = (await threshold('inspect', 'room', code)).lines.find((line) => /^\s+bo\s/.test(line)) ?? '';
    expect(bo).toContain('watching');
    expect(bo).not.toContain('score');
  });

  it('with no code prints one line for each live Room: the hub and the Room of poke', async () => {
    const { threshold, code } = await poked();
    const reply = await threshold('inspect', 'room');
    expect(reply.code).toBe(0);
    expect(reply.lines).toHaveLength(2);
    expect(reply.lines.filter((line) => line.startsWith(`${code} poke · `))).toHaveLength(1);
    expect(reply.lines.filter((line) => / hub · /.test(line))).toHaveLength(1);
  });

  it('is 25 lines or fewer for a Room of thirty travelers, and says how many it left out', async () => {
    const { threshold, code } = await poked();
    for (let n = 1; n < 30; n++) await threshold('do', '--as', `t${n}`, `enter ${code}`);
    const reply = await threshold('inspect', 'room', code);
    expect(reply.lines.length).toBeLessThanOrEqual(25);
    expect(reply.lines.at(-1)).toMatch(/\b7 more\b/);
  });

  it('refuses a code no live Room has, in a line that names the code and the Rooms there are, exit code 1', async () => {
    const { threshold, code } = await poked();
    const reply = await threshold('inspect', 'room', 'QQQQ');
    expect(reply.code).toBe(1);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('QQQQ');
    expect(reply.lines[0]).toContain(code);
  });
});

describe('threshold inspect log: the units a Room ran, and how each effect ended', () => {
  it('--last 1 after an accepted poke: the unit, and under it the effect add ada score +1, applied', async () => {
    const { threshold, code } = await poked();
    const reply = await threshold('inspect', 'log', code, '--last', '1');
    expect(reply.code).toBe(0);
    expect(reply.lines).toHaveLength(2);
    expect(reply.lines[0]).toMatch(/^r\d+ ada poke → accepted$/);
    expect(reply.lines[1]).toMatch(/^\s+r\d+\.1 add ada score \+1\s+applied\b/);
  });

  it('--failed: the refused overspend with its reason and the effect that failed with its own, and not the accepted poke', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'ada', 'overspend');
    const reply = await threshold('inspect', 'log', code, '--failed');
    expect(reply.code).toBe(0);
    expect(reply.lines[0]).toMatch(/^r\d+~1 ada overspend → refused\b.*\bempty-budget\b/);
    expect(reply.lines[1]).toMatch(/add ada coins -2\s+failed\s+empty-budget\b/);
    expect(text(reply)).not.toContain('poke');
    expect(text(reply)).not.toContain('applied');
  });

  it('shows each of the three ways an effect ends with its reason: try applies one, and its attempt is not applicable because the spend in it failed', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'ada', 'try');
    const reply = await threshold('inspect', 'log', code, '--last', '1');
    expect(reply.lines[0]).toMatch(/ada try → accepted$/);
    expect(reply.lines[1]).toMatch(/\.1 add ada score \+1\s+applied\s+written\b/);
    expect(reply.lines[2]).toMatch(/\.2 attempt\s+not-applicable\s+group-failed\b/);
    expect(reply.lines[3]).toMatch(/\.2\.1 add ada coins -2\s+failed\s+empty-budget\b/);
  });

  it('--failed on a unit that was accepted keeps its effects that did not apply, under their own numbers, and leaves out the one that did', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'ada', 'try');
    const reply = await threshold('inspect', 'log', code, '--failed');
    expect(reply.lines).toHaveLength(3);
    expect(reply.lines[1]).toMatch(/\.2 attempt\s+not-applicable/);
    expect(reply.lines[2]).toMatch(/\.2\.1 add ada coins -2\s+failed/);
  });

  it('a refused unit leaves the rev where it was, and is told apart from the unit that made that rev: the entry is r2, and then r3, r3~1 and r3~2, each with its own effects', async () => {
    const { threshold, code } = await poked();
    await threshold('do', '--as', 'ada', 'overspend');
    await threshold('do', '--as', 'ada', 'typo');
    const reply = await threshold('inspect', 'log', code);
    const [made = ''] = /^r\d+/.exec(reply.lines[1] ?? '') ?? [];
    expect(reply.lines.filter((line) => /^r/.test(line)).map((line) => line.split(' → ')[0])).toEqual([expect.stringMatching(/^r\d+ ada enter$/), `${made} ada poke`, `${made}~1 ada overspend`, `${made}~2 ada typo`]);
    expect(reply.lines[0]).not.toMatch(new RegExp(`^${made} `));
    expect(reply.lines[2]).toMatch(new RegExp(`^  ${made}\\.1 add ada score \\+1 .*actions\\.poke$`));
    expect(reply.lines[4]).toMatch(new RegExp(`^  ${made}~1\\.1 add ada score \\+1 .*actions\\.overspend$`));
    expect(text(reply)).toMatch(new RegExp(`^  ${made}~2\\.1 patch .*failed\\s+unknown-key\\b`, 'm'));
  });

  it('says which rule each effect came from', async () => {
    const { threshold, code } = await poked();
    expect((await threshold('inspect', 'log', code, '--last', '1')).lines[1]).toMatch(/applied\b.*\bactions\.poke$/);
  });

  it('--last N is the last N units, and with no --last the last ten, under a line that says how many came before', async () => {
    const { threshold, code } = await poked();
    for (let n = 0; n < 11; n++) await threshold('do', '--as', 'ada', 'poke');
    const units = (reply: Reply) => reply.lines.filter((line) => /^r\d+ /.test(line));
    expect(units(await threshold('inspect', 'log', code, '--last', '3'))).toHaveLength(3);
    const whole = await threshold('inspect', 'log', code);
    expect(units(whole)).toHaveLength(10);
    expect(whole.lines[0]).toMatch(/\b3 units before\b/);
  });

  it('a log with nothing to show says so in one line, exit code 0', async () => {
    const { threshold, code } = await poked();
    const reply = await threshold('inspect', 'log', code, '--failed');
    expect(reply.code).toBe(0);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('nothing');
  });
});

describe('threshold inspect traveler: one traveler as the server holds them', () => {
  it('says where ada is and how, and her values there: score 1 and the one coin', async () => {
    const { threshold, code } = await poked();
    const reply = await threshold('inspect', 'traveler', 'ada');
    expect(reply.code).toBe(0);
    expect(reply.lines[0]).toMatch(new RegExp(`^ada · in ${code} poke · playing$`));
    expect(text(reply)).toMatch(new RegExp(`${code} poke\\b.*\\bscore 1\\b`));
    expect(text(reply)).toMatch(/\bcoins 1\b/);
  });

  it('refuses a name no traveler has, naming those there are, exit code 1', async () => {
    const { threshold } = await poked();
    const reply = await threshold('inspect', 'traveler', 'nobody');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('nobody');
    expect(reply.lines[0]).toContain('ada');
  });
});

describe('threshold advance: a manual clock moves when it is told to', () => {
  it('prints advanced 20s and what the clock reads, and a second advance goes on from there', async () => {
    const { threshold } = await poked();
    const first = await threshold('advance', '20s');
    expect(first.code).toBe(0);
    expect(first.lines).toHaveLength(1);
    expect(first.lines[0]).toMatch(/^advanced 20s · clock 20s · /);
    expect((await threshold('advance', '1min')).lines[0]).toMatch(/^advanced 1min · clock 1min 20s · /);
  });

  it('runs the timers that fall due on the way: one set for 30 s has not run after 20s and has run after 10s more', async () => {
    const { threshold, clock } = await poked();
    let ran = 0;
    clock.after(30_000, () => void ran++);
    await threshold('advance', '20s');
    expect(ran).toBe(0);
    await threshold('advance', '10s');
    expect(ran).toBe(1);
  });

  it('what is no duration is a usage error that says what one is, exit code 2', async () => {
    const { threshold } = await poked();
    const reply = await threshold('advance', 'soon');
    expect(reply.code).toBe(2);
    expect(reply.lines[0]).toContain('20s');
  });
});

describe('the dev channel reads, and changes nothing but the clock', () => {
  it('a call of inspect is no traveler: the hub holds who it held, at the rev it had, and ada is shown what she was shown', async () => {
    const { threshold, code } = await poked();
    const hub = async () => (await threshold('inspect', 'room')).lines.find((line) => / hub · /.test(line)) ?? 'no hub';
    const before = { hub: await hub(), look: await threshold('look', '--as', 'ada') };
    await threshold('inspect', 'room', code);
    await threshold('inspect', 'log', code);
    await threshold('inspect', 'traveler', 'ada');
    await threshold('advance', '5s');
    expect(await hub()).toBe(before.hub);
    expect(await threshold('look', '--as', 'ada')).toEqual(before.look);
  });

  it('a dev message that is not as declared ends that one connection, and the next call of a traveler is still answered', async () => {
    const { threshold, connect } = await poked();
    const socket = connect();
    const heard: string[] = [];
    const closed = new Promise<void>((done) => socket.listen({ frame: (frame) => void heard.push(String(frame)), closed: done }));
    socket.send(JSON.stringify({ type: 'dev', seq: 1, ask: 'room', code: { toUpperCase: 1 } }));
    await closed;
    expect(heard.join('\n')).toContain('"bye"');
    expect((await threshold('look', '--as', 'ada')).code).toBe(0);
  });

  it('a timer that throws as the clock moves ends that one connection, exit code 2, and the next call of a traveler is still answered', async () => {
    const { threshold, clock } = await poked();
    clock.after(1_000, () => {
      throw new Error('the timer broke');
    });
    const reply = await threshold('advance', '2s');
    expect(reply.code).toBe(2);
    expect(reply.lines[0]).toContain('the timer broke');
    expect((await threshold('look', '--as', 'ada')).code).toBe(0);
  });

  it('every question has its words, and so has every refusal the channel gives', async () => {
    const questions = readdirSync(new URL('./asks/', import.meta.url)).map((file) => file.replace(/\.ts$/, ''));
    expect(questions).toEqual(expect.arrayContaining(['advance', 'diagnostics', 'log', 'room', 'rooms', 'traveler']));
    expect(await wordless('truth', questions)).toEqual([]);
    expect(await wordless('refusal', ['no-dev-channel', 'no-such-question', 'no-such-room', 'no-such-traveler', 'clock-not-manual'])).toEqual([]);
  });

  it('a question the channel does not answer is refused by name: on the wire, a done that is not accepted', async () => {
    const { connect } = await poked();
    const socket = connect();
    const answered = new Promise<string>((done) => socket.listen({ frame: (frame) => done(String(frame)), closed: () => done('closed') }));
    socket.send(JSON.stringify({ type: 'dev', seq: 4, ask: 'everything' }));
    expect(JSON.parse(await answered)).toMatchObject({ type: 'done', re: 4, accepted: false, reason: { kind: 'no-such-question' } });
    socket.close();
  });
});

describe('threshold inspect, called wrongly', () => {
  it.each([[['inspect']], [['inspect', 'everything']], [['inspect', 'log']], [['inspect', 'traveler']], [['inspect', 'log', 'ABCD', '--last', 'few']]])('%j is a usage error, exit code 2', async (args) => {
    const { threshold } = await poked();
    const reply = await threshold(...args);
    expect(reply.code).toBe(2);
    expect(reply.lines[0]).toMatch(/^usage: /);
  });
});
