import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loaded, world, type Reply } from '../support/in-process';

/**
 * Break, M1-11: the line of `.ai/residue.md` that names `modules/server/server.ts:65`, with Games of
 * `tests/break/M1-11/`. The chunk's result says that whatever is thrown while a batch is judged or applied refuses
 * that batch alone, and that the rejection of a promise a rule answers with is dropped. Three things a Game can hand
 * the dispatcher get past that, and each ends a real server for everyone on it:
 *
 * - `throws`, the action `bare`: the rule throws a thing that has no words (`Object.create(null)`). What escapes is
 *   `Cannot convert object to primitive value`: the batch caught the thing, and making a text of it threw again.
 * - `throws`, the action `late`: the rule answers with a list, and one place of the list holds a rejected promise —
 *   a helper marked `async` by mistake. The batch is refused, and nobody takes the rejection (`too late`).
 * - `cells`: its state holds bytes (`new Uint8Array(9)`), which can be copied, so `threshold check` says ACCEPTED.
 *   What escapes is `Cannot freeze array buffer views with elements`, when a traveler enters: the context a rule
 *   reads is frozen, and it is made to list the commands, outside any batch.
 *
 * Through real processes (`threshold up --fixtures tests/break/M1-11/throws,tests/break/M1-11/cells`), on the tree
 * b319b8a: `do --as dee bare` and `do --as eve "enter cells"` each printed `the server closed the connection`,
 * exit code 2; `do --as dee late` printed its refusal, exit code 1; and after each of the three the next call, of
 * any traveler, printed `cannot connect to ws://…: connect ECONNREFUSED`, exit code 2: the server was gone.
 *
 * In this process nothing ends with the server, so the same three show as a call that gets no answer, and as what
 * was thrown or rejected with nobody to catch it.
 */

const games = 'tests/break/M1-11';

/** What stands for a reply where the text client's call did not end. */
const silence: Reply = { code: -1, lines: ['no answer in 5 s'] };

/** The reply of one call of the text client, or `silence` where it has not ended after five seconds. */
async function within(reply: Promise<Reply>): Promise<Reply> {
  let timer: NodeJS.Timeout | undefined;
  const waited = new Promise<Reply>((answer) => {
    timer = setTimeout(() => answer(silence), 5_000);
  });
  try {
    return await Promise.race([reply, waited]);
  } finally {
    clearTimeout(timer);
  }
}

/** Whatever left the server with nobody to catch it. In a process of its own, each of these ends the server. */
const escaped: string[] = [];
const thrown = (what: unknown) => void escaped.push(`thrown: ${what instanceof Error ? what.message : typeof what}`);
const rejected = (what: unknown) => void escaped.push(`rejected: ${what instanceof Error ? what.message : typeof what}`);

/** Long enough for a rejection nobody took to be reported. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

beforeAll(() => {
  process.on('uncaughtException', thrown);
  process.on('unhandledRejection', rejected);
});
afterAll(() => {
  process.off('uncaughtException', thrown);
  process.off('unhandledRejection', rejected);
});
beforeEach(() => {
  escaped.length = 0;
});

describe('what a Game hands the dispatcher ends no server', () => {
  it('a rule that throws a thing with no words: the one who sent it is refused, exit code 1, and the Room goes on answering', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/throws`) });
    await threshold('do', '--as', 'ada', 'enter throws');
    const broke = await within(threshold('do', '--as', 'ada', 'bare'));
    await threshold('do', '--as', 'bo', 'enter throws');
    const after = await within(threshold('do', '--as', 'bo', 'poke'));
    await settled();

    expect(broke.lines.at(-1)).toContain('commands:');
    expect(broke.code).toBe(1);
    expect(escaped).toEqual([]);
    expect(after.lines).toContain('score 0 → 1');
    expect(after.code).toBe(0);
  }, 60_000);

  it('a rule whose list holds a promise that is rejected: its batch is refused, exit code 1, and what the promise comes to ends nothing', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/throws`) });
    await threshold('do', '--as', 'ada', 'enter throws');
    const late = await within(threshold('do', '--as', 'ada', 'late'));
    await settled();
    const after = await within(threshold('do', '--as', 'ada', 'poke'));

    expect(late.lines.at(-1)).toContain('commands:');
    expect(late.code).toBe(1);
    expect(escaped).toEqual([]);
    expect(after.lines).toContain('score 0 → 1');
    expect(after.code).toBe(0);
  }, 60_000);

  it('a Game that keeps bytes in its state, which the loader takes: a traveler who enters it is answered — the Room, or a refusal in one line', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/cells`) });
    const hub = await threshold('look', '--as', 'ada');
    const entered = await within(threshold('do', '--as', 'ada', 'enter cells'));
    await settled();

    expect(hub.code).toBe(0);
    expect(entered.lines.at(-1)).toContain('commands:');
    expect([0, 1]).toContain(entered.code);
    expect(escaped).toEqual([]);
  }, 60_000);
});
