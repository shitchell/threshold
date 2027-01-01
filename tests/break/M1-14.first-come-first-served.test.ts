import { describe, expect, it, vi } from 'vitest';
import { loaded, world, type Reply } from '../support/in-process';

/**
 * Break, M1-14: the first and third Check lines — ping's line and then the follow-on's, in that order; `win` raised
 * exactly once — pushed past one follow-on, one traveler and one trigger. The Game is `tests/break/M1-14/order`; the
 * entry triggers are those of `chain`.
 *
 * - Order: a follow-on that raises (`fork`), a raise beside a trigger (`leap`), a trigger met inside a follow-on
 *   (`late`), a follow-on that reads what the one before it wrote (`count`), one that fails and one that refuses with
 *   others queued behind them (`stumble`, `balk`), and everything a raise can carry (`send`).
 * - Triggers: two travelers and one test (`gift`, `rain`, and `greet` of `chain` as each of two enters).
 * - The budget: a trigger's raise counted as a follow-on, the count begun again by each unit, and a circle that no
 *   rule raises (`seesaw`: two triggers, each one's rule making the other's test true).
 */

/**
 * No test of this file asserts a time. The bound of each is what ends a test that hangs, and it is wide: what runs
 * beside the file slows a test and does not reach it. Alone, the slowest of them takes an eighth of a second.
 */
vi.setConfig({ testTimeout: 120_000 });

const games = 'tests/break/M1-14';

const text = (reply: Reply) => reply.lines.join('\n');
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(text(reply))?.[1] ?? '';

/** The lines of a reply that are among those named, in the order the reply printed them. */
const told = (reply: Reply, ...among: string[]) => reply.lines.filter((line) => among.includes(line));

/** How often a reply says something. */
const times = (reply: Reply, said: RegExp) => (text(reply).match(said) ?? []).length;

/** The real server with the hub and `order`, and ada and bob in one Room of it through the real text client. */
async function order(set: Record<string, unknown> = {}) {
  const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/order`), settings: set });
  const as = (name: string) => (...typed: string[]) => threshold('do', '--as', name, ...typed);
  const code = codeOf(await as('ada')('enter order confirm'));
  await as('bob')(`enter ${code} confirm`);
  await threshold('look', '--as', 'ada');
  /** What the server holds of the Room, without the count of its units. */
  const held = async () => (await threshold('inspect', 'room', code)).lines.map((line) => line.replace(/ · r\d+ · /, ' · '));
  return { threshold, code, ada: as('ada'), bob: as('bob'), held };
}

describe('follow-ons run first come, first served, each against the state at its moment', () => {
  it('a follow-on raised by a follow-on goes behind what was already queued: fork, left, right, and then the leaf that left raised', async () => {
    const { ada } = await order();
    const reply = await ada('fork');

    expect(reply.code).toBe(0);
    expect(told(reply, 'fork', 'left', 'right', 'leaf')).toEqual(['fork', 'left', 'right', 'leaf']);
  });

  it('a raise goes before the trigger its batch met, wherever in the list the points were written; a trigger met inside a follow-on goes behind what is queued', async () => {
    const { ada, bob } = await order();
    const leap = await ada('leap');
    await bob('look');
    const late = await bob('late');

    expect(told(leap, 'score 0 → 3', 'right', 'ada wins.')).toEqual(['score 0 → 3', 'right', 'ada wins.']);
    expect(told(late, 'score 0 → 3', 'right', 'bob wins.')).toEqual(['score 0 → 3', 'right', 'bob wins.']);
  });

  it('a follow-on sees what the batches before it left: the score told after the action wrote it is 1, and after one more follow-on wrote it, 2', async () => {
    const { ada } = await order();
    const reply = await ada('count');

    expect(reply.lines.filter((line) => line.startsWith('the score is'))).toEqual(['the score is 1', 'the score is 2']);
  });

  it('a follow-on that fails, and one that refuses, stop nothing queued behind them and undo nothing before them', async () => {
    const { ada, held } = await order();
    const stumble = await ada('stumble');
    const balk = await ada('balk');

    expect(stumble.code).toBe(0);
    expect(told(stumble, 'ada stumbles.', 'right')).toEqual(['ada stumbles.', 'right']);
    expect(balk.code).toBe(0);
    expect(told(balk, 'score 0 → 1', 'Nay.', 'right')).toEqual(['score 0 → 1', 'Nay.', 'right']);
    expect((await held()).join('\n')).toMatch(/ada\s+playing · coins 1 · gems 0 · tokens 1 · score 1$/m);
  });

  it('a raise carries who it is about, what it happened to and its amount', async () => {
    const { ada } = await order();

    expect((await ada('send')).lines).toContain('ada sends bob 5');
  });
});

describe("a trigger is a test on one traveler's metric", () => {
  it('points given to somebody else raise it about them, once; their next point raises nothing, and the giver has a win of their own to come', async () => {
    const { threshold, code, ada, bob } = await order();
    const gift = await ada('gift');
    await bob('poke');
    const pokes = [await ada('poke'), await ada('poke'), await ada('poke'), await ada('poke')];
    const log = await threshold('inspect', 'log', code, '--last', '20');

    expect(gift.lines).toContain('bob wins.');
    expect(pokes.map((reply) => reply.lines.includes('ada wins.'))).toEqual([false, false, true, false]);
    expect(times(log, /raise win bob/g)).toBe(1);
    expect(times(log, /raise win ada/g)).toBe(1);
  });

  it('one list that brings two travelers to the test raises it about each of them, once', async () => {
    const { ada } = await order();
    const reply = await ada('rain');

    expect(told(reply, 'ada wins.', 'bob wins.').sort()).toEqual(['ada wins.', 'bob wins.']);
  });

  it('a test that is true of everybody who enters raises once for each as they enter, and for nobody who was there already', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['chain'] });
    const first = await threshold('do', '--as', 'ada', 'enter chain confirm');
    const code = codeOf(first);
    const second = await threshold('do', '--as', 'bob', `enter ${code} confirm`);
    await threshold('do', '--as', 'ada', 'poke');
    const log = await threshold('inspect', 'log', code);

    expect(first.lines).toContain('welcome, ada');
    expect(second.lines).toContain('welcome, bob');
    expect(second.lines).not.toContain('welcome, ada');
    expect(times(log, /raise greet ada/g)).toBe(1);
    expect(times(log, /raise greet bob/g)).toBe(1);
  });
});

describe('the budget counts every follow-on of one unit, and only of that unit', () => {
  it("a trigger's raise is counted like any other: with a budget of 1, a raise and a trigger are one too many and nothing is kept; with 2, both stand", async () => {
    const tight = await order({ followOnBudget: 1 });
    const before = await tight.held();
    const over = await tight.ada('leap');
    const after = await tight.held();
    const wide = await order({ followOnBudget: 2 });
    const within = await wide.ada('leap');

    expect(over.code).toBe(1);
    expect(text(over)).toContain('Nothing happened');
    expect(after).toEqual(before);
    expect(within.code).toBe(0);
    expect(told(within, 'right', 'ada wins.')).toEqual(['right', 'ada wins.']);
  });

  it('the count begins again with each unit: with a budget of 1, three units of one follow-on each all stand', async () => {
    const { ada } = await order({ followOnBudget: 1 });
    const reply = await ada('one', 'one', 'one');

    expect(reply.code).toBe(0);
    expect(told(reply, 'one', 'right')).toEqual(['one', 'right', 'one', 'right', 'one', 'right']);
  });

  it('a circle that no rule raises — two triggers, each rule making the test of the other true — is undone at the budget like any other', async () => {
    const { ada, held } = await order({ followOnBudget: 20 });
    const before = await held();
    const reply = await ada('seesaw');

    expect(reply.code).toBe(1);
    expect(text(reply)).toContain('Nothing happened');
    expect(await held()).toEqual(before);
  });
});
