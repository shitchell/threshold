import { describe, expect, it, vi } from 'vitest';
import { hall, loaded, world, type Reply } from '../support/in-process';

/**
 * Break, M1-14: the second Check line — a unit that never ends is undone whole, the actor is told nothing happened,
 * and a later look shows the same state — pushed past what `loop` of `chain` writes (one point), and past the one kind
 * of unit it is (an action of the Game). The Games are `tests/break/M1-14/undone` and `tests/break/M1-14/door`.
 *
 * - `undone`, the action `deed`: everything a rule of this chunk can leave in a Room — a line, a point, a question, a
 *   place, a mark, a follow-on, the Room's end. The same list is then undone five ways: refused at its last effect
 *   (`refused`), in a group that fails (`group`), in a follow-on that fails (`follow`), in the action of a unit with no
 *   end (`away`), and in a follow-on of such a unit that had committed (`later`).
 * - `undone`, `rise` and `fall`: units with no end that carry a score across the test of the trigger `win`, each way.
 * - `undone`, `tempt`: a question whose `yes` starts the unit with no end, so the unit undone is an answer's.
 * - `door`: a trigger that is true of everybody who enters, and whose rule raises itself when ada enters, so the unit
 *   with no end is an entry.
 *
 * The budget is 20 follow-ons in every world of this file, so that a unit with no end is undone in a moment: how many
 * follow-ons a unit may run is not what these tests try.
 */

/**
 * No test of this file asserts a time. The bound of each is what ends a test that hangs, and it is wide: what runs
 * beside the file slows a test and does not reach it. Alone, the slowest of them takes a fifth of a second.
 */
vi.setConfig({ testTimeout: 120_000 });

const games = 'tests/break/M1-14';
const settings = { followOnBudget: 20 };

const text = (reply: Reply) => reply.lines.join('\n');
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(text(reply))?.[1] ?? '';

/** The commands a reply ends with, by name. */
function commands(reply: Reply): string[] {
  const line = reply.lines.at(-1) ?? '';
  return line.slice(line.indexOf('commands:') + 'commands:'.length).split('·').map((each) => each.trim());
}

/** What the server holds of a Room, without the count of its units: its state, and each traveler's values, place and marks. */
const holds = (reply: Reply) => reply.lines.map((line) => line.replace(/ · r\d+ · /, ' · '));

/** The real server with the hub and `undone`, and ada and bob in one Room of it through the real text client. */
async function room() {
  const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/undone`), settings });
  const as = (name: string) => (...typed: string[]) => threshold('do', '--as', name, ...typed);
  const code = codeOf(await as('ada')('enter undone confirm'));
  await as('bob')(`enter ${code} confirm`);
  await threshold('look', '--as', 'bob');
  const held = async () => holds(await threshold('inspect', 'room', code));
  return { threshold, code, ada: as('ada'), bob: as('bob'), held };
}

describe('what was undone leaves nothing in the Room', () => {
  it('the deed, kept, shows in every place the tests below look: its line, its point, its question, its place, its mark, its follow-on and the end of the Room', async () => {
    const { threshold, ada, held } = await room();
    const kept = await ada('deed');
    const seen = text(await threshold('look', '--as', 'bob'));
    const holds = (await held()).join('\n');

    expect(kept.code).toBe(0);
    expect(kept.lines).toContain('ada does the deed.');
    expect(kept.lines).toContain('an echo for ada');
    expect(kept.lines).toContain('Was it done?');
    expect(commands(kept)).toContain('yes');
    expect(commands(kept)).not.toContain('poke');
    expect(holds).toMatch(/undone · resolved · 2 here/);
    expect(holds).toMatch(/ada\s+playing · coins 1 · score 1 · at porch · marked splat/);
    expect(seen).toContain('ada does the deed.');
    expect(seen).toContain('an echo for ada');
    expect(seen).toContain('RESOLVED — ada wins. The deed is done.');
  });

  it.each([
    { way: 'refused', code: 1, told: 'Not so.' },
    { way: 'group', code: 0, told: 'ada tried.' },
    { way: 'follow', code: 0, told: 'ada tries.' },
    { way: 'away', code: 1, told: 'Nothing happened' },
    { way: 'later', code: 1, told: 'Nothing happened' },
  ])('$way: the same deed, undone, is nowhere — the server holds what it held, no question is open, the Game goes on, and nobody was told of it', async ({ way, code, told }) => {
    const { threshold, ada, held } = await room();
    const before = await held();
    const undone = await ada(way);
    const after = await held();
    const mine = await threshold('look', '--as', 'ada');
    const seen = text(await threshold('look', '--as', 'bob'));

    expect(undone.code).toBe(code);
    expect(text(undone)).toContain(told);
    expect(after).toEqual(before);
    expect(commands(mine)).not.toContain('yes');
    expect(commands(mine)).toContain('poke');
    for (const shown of [text(undone), text(mine), seen]) {
      expect(shown).not.toContain('does the deed');
      expect(shown).not.toContain('an echo for');
      expect(shown).not.toContain('Was it done?');
      expect(shown).not.toContain('RESOLVED');
      expect(shown).not.toContain('round and round');
    }
  });
});

describe('a unit undone at the budget puts back what was there before it', () => {
  it('a question that was open before the unit is open after it, and its yes still answers', async () => {
    const { ada } = await room();
    await ada('dare');
    const away = await ada('rise');
    const answered = await ada('yes');

    expect(away.code).toBe(1);
    expect(commands(away)).toEqual(expect.arrayContaining(['yes', 'no']));
    expect(answered.code).toBe(0);
    expect(answered.lines).toContain('ada jumps.');
    expect(commands(answered)).not.toContain('yes');
  });

  it('an answer whose unit never ends is undone with it: told nothing happened, exit code 1, no point kept, and the question is open again', async () => {
    const { ada, held } = await room();
    await ada('tempt');
    const before = await held();
    const answered = await ada('yes');

    expect(answered.code).toBe(1);
    expect(text(answered)).toContain('Nothing happened');
    expect(await held()).toEqual(before);
    expect(commands(answered)).toEqual(expect.arrayContaining(['yes', 'no']));
  });

  it('a trigger whose test the undone unit made true raises when the test becomes true for real; one whose test it made false does not raise again', async () => {
    const { ada } = await room();
    await ada('poke', 'poke');
    const risen = await ada('rise');
    const third = await ada('poke');
    const fallen = await ada('fall');
    const fourth = await ada('poke');

    expect(risen.code).toBe(1);
    expect(text(risen)).not.toContain('wins');
    expect(third.lines).toContain('score 2 → 3');
    expect(third.lines.filter((line) => line === 'ada wins.')).toHaveLength(1);
    expect(fallen.code).toBe(1);
    expect(fourth.lines).toContain('score 3 → 4');
    expect(text(fourth)).not.toContain('wins');
  });
});

describe('an entry is a unit too', () => {
  /** The real server with the hub and `door`: zed in a Room of it, whose own entry came to an end, and ada in the hub. */
  async function door() {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/door`), settings });
    const first = await threshold('do', '--as', 'zed', 'enter door confirm');
    await threshold('do', '--as', 'ada', 'look');
    return { threshold, first, code: codeOf(first) };
  }

  it('whoever enters with a unit that never ends is told nothing happened, and the exit code is 1', async () => {
    const { threshold, first, code } = await door();
    const entered = await threshold('do', '--as', 'ada', `enter ${code} confirm`);

    expect(first.code).toBe(0);
    expect(first.lines).toContain('welcome, zed');
    expect(text(entered)).not.toContain('welcome, ada');
    expect(text(entered)).toContain('Nothing happened');
    expect(entered.code).toBe(1);
  });

  it('that entry is undone with its unit: a later look shows them in the hub, the server holds the Room as it was, and who was in it saw nobody come', async () => {
    const { threshold, code } = await door();
    const before = await threshold('inspect', 'room', code);
    await threshold('do', '--as', 'ada', `enter ${code} confirm`);
    const after = await threshold('look', '--as', 'ada');
    const seen = await threshold('look', '--as', 'zed');

    expect(text(seen)).not.toContain('welcome, ada');
    expect(hall(after)).toContain('hub');
    expect(hall(seen)).not.toContain('ada');
    expect(holds(await threshold('inspect', 'room', code))).toEqual(holds(before));
  });

  it('whatever became of that entry, who was in the Room goes on playing: their next act is answered and kept, as the one before it was', async () => {
    const { threshold, code } = await door();
    const before = await threshold('do', '--as', 'zed', 'poke');
    await threshold('do', '--as', 'ada', `enter ${code} confirm`);
    const next = await threshold('do', '--as', 'zed', 'poke');

    expect(before.code).toBe(0);
    expect(before.lines).toContain('score 0 → 1');
    expect(next.code).toBe(0);
    expect(next.lines).toContain('score 1 → 2');
  });
});
