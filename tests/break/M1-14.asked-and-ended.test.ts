import { describe, expect, it } from 'vitest';
import { hall, loaded, world, type Reply } from '../support/in-process';

/**
 * Break, M1-14: the fourth, fifth and sixth Check lines — a question's lines with `yes` and `no` offered until it is
 * answered; `RESOLVED — …` with its `because`; a Room that empties is gone and still prints its outcome — pushed past
 * the one question `dare` of `chain` puts (to who acted, with one line for its `yes`), past the one end `finish`
 * makes, and past a Room of one traveler. The Games are `asked`, `doorman` and `door` of `tests/break/M1-14`.
 *
 * - `asked`: a question to somebody else (`quiz`); a `yes` that goes on — points that meet a trigger's test and a
 *   follow-on (`bet`), the next question (`twice`), a price nobody can pay (`loan`), the Room's end (`pact`); and a
 *   Room that ends twice, in one list (`again`) and in one unit (`both`).
 * - `doorman`: a question put by a trigger on entry, so that it is the reply of an entry that asks.
 * - `door`: an entry whose follow-on breaks, fails, refuses or ends the Room.
 */

const games = 'tests/break/M1-14';

const text = (reply: Reply) => reply.lines.join('\n');
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(text(reply))?.[1] ?? '';

/** The commands a reply ends with, by name. */
function commands(reply: Reply): string[] {
  const line = reply.lines.at(-1) ?? '';
  return line.slice(line.indexOf('commands:') + 'commands:'.length).split('·').map((each) => each.trim());
}

/** The lines of a reply that are among those named, in the order the reply printed them. */
const told = (reply: Reply, ...among: string[]) => reply.lines.filter((line) => among.includes(line));

/** The real server with the hub and one Game of this folder, through the real text client. */
async function server(game: string) {
  const { threshold } = world({ games: ['hub'], fixtures: await loaded(`${games}/${game}`) });
  const as = (name: string) => (...typed: string[]) => threshold('do', '--as', name, ...typed);
  return { threshold, as };
}

/** That server with `asked`, and ada and bob in one Room of it. */
async function asked() {
  const { threshold, as } = await server('asked');
  const code = codeOf(await as('ada')('enter asked confirm'));
  await as('bob')(`enter ${code} confirm`);
  await threshold('look', '--as', 'ada');
  /** What the server holds of the Room: its first line says whether it is resolved, how many are here and whether it has ended. */
  const held = async () => threshold('inspect', 'room', code);
  return { threshold, code, ada: as('ada'), bob: as('bob'), held };
}

describe('a question is put to one traveler, and its yes is a batch like any other', () => {
  it('a question put to somebody else is theirs alone: they are offered yes and no, who put it is refused a yes, and their yes applies its effects', async () => {
    const { threshold, ada, bob } = await asked();
    const put = await ada('quiz');
    const theirs = await threshold('look', '--as', 'bob');
    const mine = await ada('yes');
    const answered = await bob('yes');

    expect(put.code).toBe(0);
    expect(commands(put)).not.toContain('yes');
    expect(theirs.lines).toContain('Do you yield?');
    expect(commands(theirs)).toEqual(expect.arrayContaining(['yes', 'no']));
    expect(mine.code).toBe(1);
    expect(text(mine)).not.toContain('Yielded.');
    expect(answered.code).toBe(0);
    expect(answered.lines).toContain('Yielded.');
    expect(commands(answered)).not.toContain('yes');
  });

  it("a yes goes on as any batch does: its points, then the follow-on it raised, then the trigger whose test the points met", async () => {
    const { ada } = await asked();
    await ada('bet');
    const answered = await ada('yes');

    expect(answered.code).toBe(0);
    expect(told(answered, 'score 0 → 3', 'an echo for ada', 'ada wins.')).toEqual(['score 0 → 3', 'an echo for ada', 'ada wins.']);
    expect(commands(answered)).not.toContain('yes');
  });

  it('a yes that asks the next question leaves that one open, and the yes to that one closes it', async () => {
    const { ada } = await asked();
    await ada('twice');
    const first = await ada('yes');
    const second = await ada('yes');

    expect(first.code).toBe(0);
    expect(first.lines).toContain('Really sure?');
    expect(commands(first)).toEqual(expect.arrayContaining(['yes', 'no']));
    expect(second.lines).toContain('ada is sure.');
    expect(commands(second)).not.toContain('yes');
  });

  it('a yes whose effects fail is refused and nothing of it is kept: exit code 1, the coin still held, the question still open; no then closes it', async () => {
    const { ada, held } = await asked();
    await ada('loan');
    const refused = await ada('yes');
    const holds = text(await held());
    const closed = await ada('no');
    const late = await ada('yes');

    expect(refused.code).toBe(1);
    expect(text(refused)).not.toContain('Paid.');
    expect(commands(refused)).toEqual(expect.arrayContaining(['yes', 'no']));
    expect(holds).toMatch(/ada\s+playing · coins 1$/m);
    expect(closed.code).toBe(0);
    expect(commands(closed)).not.toContain('yes');
    expect(late.code).toBe(1);
  });

  it('a question put at the door is in the reply of the entry, with yes and no; each who enters has their own, and the yes of one leaves the other open', async () => {
    const { threshold, as } = await server('doorman');
    const first = await as('ada')('enter doorman confirm');
    const second = await as('bob')(`enter ${codeOf(first)} confirm`);
    const answered = await as('ada')('yes');
    const theirs = await threshold('look', '--as', 'bob');
    const last = await as('bob')('yes');

    expect(first.lines).toContain('Wipe your feet?');
    expect(commands(first)).toEqual(expect.arrayContaining(['yes', 'no']));
    expect(second.lines).toContain('Wipe your feet?');
    expect(answered.lines).toContain('ada wipes their feet.');
    expect(commands(answered)).not.toContain('yes');
    expect(theirs.lines).toContain('Wipe your feet?');
    expect(commands(theirs)).toEqual(expect.arrayContaining(['yes', 'no']));
    expect(last.lines).toContain('bob wipes their feet.');
    expect(commands(last)).not.toContain('yes');
  });
});

describe('a Room ends once, and its outcome outlasts it', () => {
  it('a yes that ends the Room: RESOLVED with its because, for both travelers, and inspect room says resolved', async () => {
    const { threshold, ada, held } = await asked();
    await ada('pact');
    const answered = await ada('yes');

    expect(answered.lines).toContain('RESOLVED — ada wins. By pact.');
    expect((await threshold('look', '--as', 'bob')).lines).toContain('RESOLVED — ada wins. By pact.');
    expect((await held()).lines[0]).toMatch(/ asked · r\d+ · resolved · 2 here/);
  });

  it.each([
    { way: 'again', stands: 'RESOLVED — ada wins. First.', lost: 'Second.' },
    { way: 'both', stands: 'RESOLVED — bob wins. By hand.', lost: 'Seven links.' },
  ])('$way: of two ends in one unit the first stands, and the second is shown to nobody and kept nowhere', async ({ way, stands, lost }) => {
    const { threshold, ada, held } = await asked();
    const ended = await ada(way);
    const theirs = await threshold('look', '--as', 'bob');
    const holds = text(await held());

    expect(ended.code).toBe(0);
    expect(ended.lines).toContain(stands);
    expect(theirs.lines).toContain(stands);
    expect(holds).toContain(stands);
    for (const shown of [text(ended), text(theirs), holds]) expect(shown).not.toContain(lost);
  });

  it('a Room that two travelers ended is gone when the second has left, not the first: then it is ended, counts both, prints its outcome, and its code opens no door', async () => {
    const { threshold, code, ada, bob, held } = await asked();
    await ada('again');
    await bob('leave');
    const live = await held();
    await ada('leave');
    const gone = await held();
    const every = await threshold('inspect', 'room');
    const back = await ada(`enter ${code} confirm`);

    expect(live.lines[0]).toMatch(/ asked · r\d+ · resolved · 1 here/);
    expect(live.lines[0]).not.toContain('ended');
    expect(gone.lines[0]).toMatch(/ asked · r\d+ · resolved · ended · 2 were here/);
    expect(text(gone)).toContain('RESOLVED — ada wins. First.');
    expect(every.lines.filter((line) => line.startsWith(`${code} asked`) && line.includes('ended'))).toHaveLength(1);
    expect(back.code).toBe(1);
    expect(hall(await threshold('look', '--as', 'ada'))).toContain('hub');
  });
});

describe('an entry that ends keeps who entered, whatever became of what it set off', () => {
  it.each([
    { who: 'bob', how: 'breaks', why: 'the door is stuck', unsaid: 'welcome, bob' },
    { who: 'cy', how: 'fails', why: 'No coins', unsaid: 'cy trips.' },
    { who: 'dee', how: 'refuses', why: 'Not today.', unsaid: 'dee knocks.' },
  ])('$who, whose follow-on $how: it is undone alone — they are in the Room with exit code 0 and told why, its line is shown to nobody, and the next traveler is answered', async ({ who, why, unsaid }) => {
    const { threshold, as } = await server('door');
    const code = codeOf(await as('zed')('enter door confirm'));
    const entered = await as(who)(`enter ${code} confirm`);
    const seen = await threshold('look', '--as', 'zed');
    const next = await as('zed')('poke');

    expect(entered.code).toBe(0);
    expect(hall(entered)).toContain(`${who} (you)`);
    expect(text(entered)).toContain(why);
    expect(hall(seen)).toContain(who);
    for (const shown of [text(entered), text(seen)]) expect(shown).not.toContain(unsaid);
    expect(next.code).toBe(0);
    expect(next.lines).toContain('score 0 → 1');
  });

  it('eve, whose follow-on ends the Room: the entry shows RESOLVED with its because, and inspect room says resolved', async () => {
    const { threshold, as } = await server('door');
    const code = codeOf(await as('zed')('enter door confirm'));
    const entered = await as('eve')(`enter ${code} confirm`);

    expect(entered.code).toBe(0);
    expect(entered.lines).toContain('RESOLVED — eve wins. First in.');
    expect((await threshold('inspect', 'room', code)).lines[0]).toMatch(/ door · r\d+ · resolved · 2 here/);
  });
});
