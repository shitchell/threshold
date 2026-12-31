import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loaded, world, type Reply } from '../../../tests/support/in-process';
import { catalogue } from '../boot';
import { manualClock } from '../clock';
import { settings } from '../config';
import { defaults } from '../loader';
import { node } from '../node';
import { seeded } from '../random';
import { Rooms } from '../rooms';
import memoryStore from '../store/memory';
import type { Applying } from './apply';
import remove from './effects/remove';
import type { Unit } from './index';
import type { Row } from './table';
import { holds } from './when';

const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(reply.lines.join('\n'))?.[1] ?? '';
const commandsOf = (reply: Reply) => (reply.lines.at(-1) ?? '').replace(/^.*commands: /, '').split(' · ');
const text = (reply: Reply) => reply.lines.join('\n');
/** How many server notices a reply counts: the number on its line, and 0 where it has no such line. */
const noticesOf = (reply: Reply) => Number(/^(\d+) server notices?$/m.exec(reply.lines.join('\n'))?.[1] ?? 0);

/** The real server with the hub and the fixture Game `chain`, and ada in a Room of it through the real text client. */
async function chain(set: Record<string, unknown> = {}) {
  const { threshold } = world({ games: ['hub'], fixtures: ['chain'], settings: set });
  const as = (name: string) => (...commands: string[]) => threshold('do', '--as', name, ...commands);
  const entered = await as('ada')('enter chain confirm');
  return { threshold, entered, code: codeOf(entered), ada: as('ada'), as };
}

describe('a follow-on runs after its cause, as a batch of its own', () => {
  it('ping: the line of ping, then the line of the follow-on it raised, in that order', async () => {
    const { ada } = await chain();
    const reply = await ada('ping');
    expect(reply.code).toBe(0);
    expect(reply.lines.indexOf('ping from ada')).toBeGreaterThanOrEqual(0);
    expect(reply.lines.indexOf('pong to ada')).toBeGreaterThan(reply.lines.indexOf('ping from ada'));
  });

  it('a follow-on that fails is undone alone: what raised it stands, the actor is told why, and the log says what was undone', async () => {
    const { ada, threshold, code } = await chain();
    const reply = await ada('fumble');
    expect(reply.code).toBe(0);
    expect(reply.lines).toContain('ada fumbles.');
    expect(reply.lines).toContain('No coins left.');
    expect(text(await threshold('inspect', 'room', code))).toMatch(/ada\s+playing · coins 1$/m);
    const log = text(await threshold('inspect', 'log', code, '--last', '1'));
    expect(log).toMatch(/ada fumble → accepted/);
    expect(log).toMatch(/add ada score \+1\s+undone .* on\.pay/);
    expect(log).toMatch(/add ada coins -2\s+failed\s+empty-budget · on\.pay/);
  });

  it('a follow-on whose rule throws is refused alone: what raised it stands, the actor is told, and the next traveler is answered', async () => {
    const { ada, as, code } = await chain();
    const reply = await ada('crash');
    expect(reply.code).toBe(0);
    expect(reply.lines).toContain('ada lights the fuse.');
    expect(text(reply)).toContain('the fuse was wet');
    expect((await as('bob')(`enter ${code} confirm`)).code).toBe(0);
  });

  it('a table in `on` is read by the kind of the thing the action happened to, and a key that is a traveler’s name is no id of theirs: the entry `bob` answers no touch of the traveler bob', async () => {
    const { ada, as, code } = await chain();
    await as('bob')(`enter ${code} confirm`);
    const onBob = await ada('tag');
    expect(onBob.lines).toContain('ada touches bob.');
    expect(onBob.lines).not.toContain('bob flinches.');
    const onAda = await as('bob')('tag');
    expect(onAda.lines).toContain('bob touches ada.');
    expect(onAda.lines).not.toContain('bob flinches.');
  });
});

describe('a unit may run followOnBudget follow-ons, and one more undoes the whole unit', () => {
  it('loop: refused with exit code 1 and told nothing happened; nothing of the unit is kept; the log and a server notice say so', async () => {
    const { ada, threshold, code } = await chain({ followOnBudget: 5 });
    const before = noticesOf(await threshold('look', '--as', 'ada'));
    const reply = await ada('loop');
    expect(reply.code).toBe(1);
    expect(text(reply)).toContain('Nothing happened');
    expect(text(await threshold('inspect', 'room', code))).toMatch(/ada\s+playing · coins 1$/m);
    const failed = text(await threshold('inspect', 'log', code, '--failed'));
    expect(failed).toMatch(/ada loop → refused: runaway/);
    expect(failed).toMatch(/whole unit undone .* 5 follow-ons/);
    expect(noticesOf(await threshold('look', '--as', 'ada'))).toBe(before + 1);
    expect((await ada('poke')).lines).toContain('score 0 → 1');
  });

  it('a unit that ran away keeps in the log its action and its first follow-on, which show the circle; running away again raises no second notice', async () => {
    const { ada, threshold, code } = await chain({ followOnBudget: 5 });
    await ada('loop');
    const counted = noticesOf(await threshold('look', '--as', 'ada'));
    const log = (await threshold('inspect', 'log', code, '--last', '1')).lines;
    expect(log.filter((line) => /raise again ada .* actions\.loop/.test(line))).toHaveLength(1);
    expect(log.filter((line) => /raise again ada .* on\.again/.test(line))).toHaveLength(1);
    expect((await ada('loop')).code).toBe(1);
    expect(noticesOf(await threshold('look', '--as', 'ada'))).toBe(counted);
  });

  it('a chain that ends at the budget is kept whole: with a budget of 1, ping and its one follow-on both stand, and no notice is raised', async () => {
    const { ada, threshold } = await chain({ followOnBudget: 1 });
    const before = noticesOf(await threshold('look', '--as', 'ada'));
    const reply = await ada('ping');
    expect(reply.code).toBe(0);
    expect(reply.lines).toEqual(expect.arrayContaining(['ping from ada', 'pong to ada']));
    expect(noticesOf(await threshold('look', '--as', 'ada'))).toBe(before);
  });

  it('with a budget of 0, one follow-on is one too many: ping itself is undone', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['chain'], settings: { followOnBudget: 0 } });
    const entered = await threshold('do', '--as', 'ada', 'enter chain confirm');
    expect(text(entered)).not.toContain('welcome, ada');
    const reply = await threshold('do', '--as', 'ada', 'ping');
    expect(reply.code).toBe(1);
    expect(text(reply)).not.toContain('ping from ada');
  });
});

describe('a trigger raises when its test becomes true', () => {
  it('win is raised exactly once, by the poke that brought the score to 3, and not again by the fourth', async () => {
    const { ada, threshold, code } = await chain();
    const replies = [await ada('poke'), await ada('poke'), await ada('poke'), await ada('poke')];
    expect(replies.map((reply) => reply.lines.includes('ada wins the chain.'))).toEqual([false, false, true, false]);
    const log = (await threshold('inspect', 'log', code)).lines;
    const raised = log.flatMap((line, at) => (/raise win/.test(line) ? [at] : []));
    const pokes = log.flatMap((line, at) => (/ada poke → accepted/.test(line) ? [at] : []));
    expect(raised).toHaveLength(1);
    expect(pokes).toHaveLength(4);
    expect(raised[0]).toBeGreaterThan(pokes[2] as number);
    expect(raised[0]).toBeLessThan(pokes[3] as number);
  });

  it('it raises again once the test has been false in between', async () => {
    const { ada } = await chain();
    await ada('poke', 'poke', 'poke', 'reset');
    const again = await ada('poke', 'poke', 'poke');
    expect(again.lines.filter((line) => line === 'ada wins the chain.')).toHaveLength(1);
  });

  it('a test that is already true when a traveler enters raises once, on entry', async () => {
    const { ada, entered } = await chain();
    expect(entered.lines.filter((line) => line === 'welcome, ada')).toHaveLength(1);
    expect(text(await ada('poke'))).not.toContain('welcome');
  });
});

describe('a question is open until it is answered', () => {
  it('dare: the lines of the question, and yes and no among the commands; yes: the line of its effects, and neither command any more', async () => {
    const { ada } = await chain();
    const dared = await ada('dare');
    expect(dared.code).toBe(0);
    expect(dared.lines).toEqual(expect.arrayContaining(['Jump the gap?', 'It is a long way down.']));
    expect(commandsOf(dared)).toEqual(expect.arrayContaining(['yes', 'no']));
    const answered = await ada('yes');
    expect(answered.code).toBe(0);
    expect(answered.lines).toContain('ada jumps.');
    expect(commandsOf(answered)).not.toContain('yes');
    expect(commandsOf(answered)).not.toContain('no');
  });

  it('no: the question closes and none of its effects apply', async () => {
    const { ada } = await chain();
    await ada('dare');
    const answered = await ada('no');
    expect(answered.code).toBe(0);
    expect(text(answered)).not.toContain('jumps');
    expect(commandsOf(answered)).not.toContain('no');
  });

  it('with no question open, yes is no command; a second question while one is open is refused; nobody else is asked', async () => {
    const { ada, as, code, threshold } = await chain();
    expect((await ada('yes')).code).toBe(1);
    await ada('dare');
    const second = await ada('dare');
    expect(second.code).toBe(1);
    expect(text(second)).toContain('question to answer first');
    const bob = await as('bob')(`enter ${code} confirm`);
    expect(commandsOf(bob)).not.toContain('yes');
    expect(text(await threshold('look', '--as', 'bob'))).not.toContain('Jump the gap?');
    expect((await threshold('look', '--as', 'ada')).lines).toContain('Jump the gap?');
  });
});

describe('a traveler who leaves', () => {
  it('has no question open when they come back, and a trigger whose test is true of them raises again on that entry', async () => {
    const { ada, as, code } = await chain();
    await as('bob')(`enter ${code} confirm`);
    await ada('dare');
    await ada('leave');
    const back = await ada(`enter ${code} confirm`);
    expect(back.code).toBe(0);
    expect(commandsOf(back)).not.toContain('yes');
    expect(back.lines).not.toContain('Jump the gap?');
    expect(back.lines.filter((line) => line === 'welcome, ada')).toHaveLength(1);
  });
});

describe('resolve ends the Room, and its outcome stays readable', () => {
  it('finish: RESOLVED with its because; inspect room says resolved; the Game takes no more actions and look still shows the result', async () => {
    const { ada, threshold, code } = await chain();
    const finished = await ada('finish');
    expect(finished.code).toBe(0);
    expect(finished.lines).toContain('RESOLVED — ada wins. The chain is whole.');
    expect(text(await threshold('inspect', 'room', code))).toContain('· resolved ·');
    expect((await ada('poke')).code).toBe(1);
    expect((await threshold('look', '--as', 'ada')).lines).toContain('RESOLVED — ada wins. The chain is whole.');
  });

  it('after finish, leave empties the Room and it is gone; inspect room still prints the outcome, from the list of ended Rooms', async () => {
    const { ada, threshold, code } = await chain();
    await ada('finish');
    expect((await ada('leave')).code).toBe(0);
    expect((await ada(`enter ${code} confirm`)).code).toBe(1);
    const ended = await threshold('inspect', 'room', code);
    expect(ended.code).toBe(0);
    expect(text(ended)).toMatch(new RegExp(`^${code} chain · .*resolved · ended`, 'm'));
    expect(text(ended)).toContain('RESOLVED — ada wins. The chain is whole.');
    expect(text(ended)).toMatch(/ada\s+gone/);
    expect(text(await threshold('inspect', 'room'))).toMatch(new RegExp(`^${code} chain · .*ended`, 'm'));
  });

  it('a Room that emptied before it resolved is in the list too, with no outcome; a code that was never a Room is still refused', async () => {
    const { ada, threshold, code } = await chain();
    await ada('leave');
    const ended = await threshold('inspect', 'room', code);
    expect(text(ended)).toMatch(/playing · ended/);
    expect(text(ended)).not.toContain('RESOLVED');
    expect((await threshold('inspect', 'room', 'ZZZZ')).code).toBe(1);
  });

  it("core.resolve as data: when anyone's score is at least 7 the Room resolves by itself, for whoever met the test", async () => {
    const { ada } = await chain();
    const before = await ada('poke', 'poke', 'poke', 'poke', 'poke', 'poke');
    expect(text(before)).not.toContain('RESOLVED');
    expect((await ada('poke')).lines).toContain('RESOLVED — ada wins. Seven links.');
  });
});

describe('the When predicates', () => {
  const row = (name: string, values: Row['values'], at?: string): Row => ({ id: name, kind: 'traveler', name, values, ...(at === undefined ? {} : { at }) });
  const rows = [row('ada', { score: 3, ready: true }, 'porch'), row('bob', { score: 1, ready: true }, 'porch')];

  it('everyone: every traveler meets the test; nobody at all meets nothing', () => {
    expect(holds({ everyone: { metric: 'ready', is: true } }, rows)).toBe(true);
    expect(holds({ everyone: { metric: 'score', atLeast: 2 } }, rows)).toBe(false);
    expect(holds({ everyone: { metric: 'ready', is: true } }, [])).toBe(false);
  });

  it('a bound is met at the bound itself: at most 0 holds of 0 and not of 1, at least 3 of 3 and not of 2', () => {
    expect(holds({ anyone: { metric: 'health', atMost: 0 } }, [row('ada', { health: 0 })])).toBe(true);
    expect(holds({ anyone: { metric: 'health', atMost: 0 } }, [row('ada', { health: 1 })])).toBe(false);
    expect(holds({ anyone: { metric: 'score', atLeast: 3 } }, [row('ada', { score: 3 })])).toBe(true);
    expect(holds({ anyone: { metric: 'score', atLeast: 3 } }, [row('ada', { score: 2 })])).toBe(false);
  });

  it('anyone: one traveler who meets the test is enough, between both bounds where both are given', () => {
    expect(holds({ anyone: { metric: 'score', atLeast: 2 } }, rows)).toBe(true);
    expect(holds({ anyone: { metric: 'score', atLeast: 2, atMost: 2 } }, rows)).toBe(false);
    expect(holds({ anyone: { metric: 'score', atMost: 0 } }, rows)).toBe(false);
  });

  it('everyoneAt: every traveler is at the place named', () => {
    expect(holds({ everyoneAt: 'porch' }, rows)).toBe(true);
    expect(holds({ everyoneAt: 'porch' }, [...rows, row('cy', {})])).toBe(false);
  });
});

describe('the effects that move things', () => {
  it('place: the traveler is at the place named, as inspect room shows', async () => {
    const { ada, threshold, code } = await chain();
    expect((await ada('step')).code).toBe(0);
    expect(text(await threshold('inspect', 'room', code))).toMatch(/ada\s+playing · .*at porch/);
  });

  it('mark: the mark stays on the thing, as inspect room shows', async () => {
    const { ada, threshold, code } = await chain();
    expect((await ada('brand')).code).toBe(0);
    expect(text(await threshold('inspect', 'room', code))).toMatch(/ada\s+playing · .*marked splat/);
  });

  it("cue: a cue's text with the names filled in, and silence for a cue that has none", async () => {
    const { ada } = await chain();
    expect((await ada('cheer')).lines[0]).toBe('ada hears a fanfare.');
    const hushed = await ada('hush');
    expect(hushed.code).toBe(0);
    expect(hushed.lines[0]).toBe('after the hush');
  });

  it('remove: a traveler is not removed, and the action is refused; a thing that is not there is not applicable, and the batch carries on', async () => {
    const { ada, threshold, code } = await chain();
    expect((await ada('vanish')).code).toBe(1);
    const swept = await ada('sweep');
    expect(swept.code).toBe(0);
    expect(swept.lines[0]).toBe('swept');
    expect(text(await threshold('inspect', 'log', code, '--failed'))).toMatch(/remove dust\s+not-applicable\s+no-such-thing/);
  });

  it('remove: a thing that is no traveler is out of the Room for good', () => {
    const things = new Map<string, Row>([['dust', { id: 'dust', kind: 'dust', name: 'dust', values: {} }]]);
    const on = { thing: (id: unknown) => things.get(String(id)), held: { things } } as unknown as Applying;
    expect(remove({ effect: 'remove', thing: 'dust' }, on)).toMatchObject({ outcome: 'applied', data: { thing: 'dust' } });
    expect([...things.keys()]).toEqual([]);
  });
});

describe('a unit applies whole or not at all', () => {
  it('one input that a spine turns into two actions, the second refused: the unit is refused and nothing of the first is kept', async () => {
    const served = await catalogue({ games: ['hub'], fixtures: [fileURLToPath(new URL('../../../tests/fixtures/games/chain', import.meta.url))] }, defaults);
    const host = served.hosts.get('chain');
    if (host === undefined) throw new Error('chain did not load');
    const both: typeof host = {
      ...host,
      handle: (room, input) => (input.name === 'both' ? [{ name: 'first', who: input.who }, { name: 'second', who: input.who }] : host.handle(room, input)),
    };
    const at = node({ id: 'lan', type: 'realm' });
    for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
    const rooms = new Rooms(at, { ...served, hosts: new Map(served.hosts).set('chain', both) }, seeded(7), memoryStore(), manualClock());
    const ada = { name: 'ada' };
    rooms.arrive(ada);
    expect(rooms.enter(ada, 'chain', 'play', true)).toBeUndefined();

    const ended: Unit[] = [];
    rooms.act(ada, { name: 'both' }, (unit) => void ended.push(unit));
    rooms.act(ada, { name: 'poke' }, (unit) => void ended.push(unit));
    expect(ended[0]).toMatchObject({ accepted: false, refusal: { words: 'The second half cannot be.' } });
    expect(ended[1]?.records).toMatchObject([{ effect: 'add', outcome: 'applied', data: { metric: 'score', from: 0, to: 1 } }]);
  });
});

describe('an entry is a unit whose action is the joining: one that runs away is undone with it', () => {
  const settings = { followOnBudget: 20 };
  /** The Game of the breaker's file: a trigger that is true of everybody who enters, and whose rule raises itself when ada enters. */
  const door = 'tests/break/M1-14/door';

  /** The real server with the hub and `door`: zed in a Room of it, and ada and then bob in the hub. */
  async function doors() {
    const { threshold, server } = world({ games: ['hub'], fixtures: await loaded(door), settings });
    const code = codeOf(await threshold('do', '--as', 'zed', 'enter door confirm'));
    const hub = codeOf(await threshold('do', '--as', 'ada', 'look'));
    await threshold('do', '--as', 'bob', 'look');
    const held = async () => [text(await threshold('inspect', 'room', code)), text(await threshold('inspect', 'room', hub)), server.store.get('traveler/ada')];
    return { threshold, code, hub, held };
  }

  it('the Room and the hub are held as they were — who is there, in the order they came, and the count of units — the store keeps them in the hub, and the log keeps the unit as one that left nothing', async () => {
    const { threshold, code, hub, held } = await doors();
    const before = await held();
    const entered = await threshold('do', '--as', 'ada', `enter ${code} confirm`);

    expect(entered.code).toBe(1);
    expect(before[1]).toMatch(/ada[^]*bob/);
    expect(before[2]).toEqual({ room: hub, presence: 'playing' });
    expect(await held()).toEqual(before);
    expect(text(await threshold('inspect', 'log', code, '--failed'))).toMatch(/^r\d+~1 ada enter → refused: runaway/m);
  });

  it('who never got in had no seat: the Room, once it has ended, lists who sat in it and not them', async () => {
    const { threshold, code } = await doors();
    await threshold('do', '--as', 'ada', `enter ${code} confirm`);
    await threshold('do', '--as', 'zed', 'leave');
    const ended = text(await threshold('inspect', 'room', code));

    expect(ended).toMatch(/zed\s+gone/);
    expect(ended).not.toContain('ada');
  });

  it('what the hub held for them it holds still: their question is open, and a trigger met of them does not raise again', async () => {
    const { threshold } = world({ games: [], fixtures: ['chain', ...(await loaded(door))], settings: { ...settings, hub: 'chain' } });
    const ada = (...commands: string[]) => threshold('do', '--as', 'ada', ...commands);
    const dared = await ada('dare');
    const entered = await ada('enter door confirm');
    const open = commandsOf(await threshold('look', '--as', 'ada'));
    const answered = await ada('yes');

    expect(text(dared)).toContain('welcome, ada');
    expect(entered.code).toBe(1);
    expect(text(entered)).toContain('Nothing happened');
    expect(open).toEqual(expect.arrayContaining(['yes', 'no']));
    expect(open.filter((command) => command.startsWith('enter '))).toHaveLength(1);
    expect(answered.lines).toContain('ada jumps.');
    expect(answered.lines).not.toContain('welcome, ada');
  });
});
