import { describe, expect, it } from 'vitest';
import { connect } from '../../shared/client';
import { hall, world, type Reply } from '../../../tests/support/in-process';

const fixtures = ['poke', 'tables', 'two-seats', 'sealed-door'];

/** The four-letter code of the Room a reply shows. */
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(hall(reply))?.[1] ?? '';

describe('a traveler enters a Game by its id', () => {
  it('the reply shows the Game and the four-letter code of its Room, and the exit code is 0', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'ada', 'enter poke');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toMatch(/poke [A-Z]{4} · here: ada \(you\)/);
  });

  it('the Room has a code of its own, which is not the hub’s', async () => {
    const { threshold } = world({ fixtures });
    const hub = codeOf(await threshold('look', '--as', 'ada'));
    const room = codeOf(await threshold('do', '--as', 'ada', 'enter poke'));
    expect(room).toMatch(/^[A-Z]{4}$/);
    expect(room).not.toBe(hub);
  });

  it('the traveler is no longer in the hub: who looks there is not shown them', async () => {
    const { threshold } = world({ fixtures });
    await threshold('do', '--as', 'ada', 'enter poke');
    const reply = await threshold('look', '--as', 'bo');
    expect(hall(reply)).toContain('hub');
    expect(hall(reply)).not.toContain('ada');
  });

  it('in a Room leave is a command and enter is not; in the hub enter is one and leave is not', async () => {
    const { threshold } = world({ fixtures });
    const hub = await threshold('look', '--as', 'ada');
    const room = await threshold('do', '--as', 'ada', 'enter poke');
    expect(hub.lines.at(-1)).toContain('enter');
    expect(hub.lines.at(-1)).not.toContain('leave');
    expect(room.lines.at(-1)).toContain('leave');
    expect(room.lines.at(-1)).not.toContain('enter');
  });

  it('a traveler in a Room who sends enter is refused, and stays where they are', async () => {
    const { threshold } = world({ fixtures });
    const entered = await threshold('do', '--as', 'ada', 'enter poke');
    const again = await threshold('do', '--as', 'ada', 'enter tables');
    expect(again.code).toBe(1);
    expect(codeOf(await threshold('look', '--as', 'ada'))).toBe(codeOf(entered));
  });
});

describe('a Room is shared by its code', () => {
  it('who enters the code is in that Room: their view names who was there', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter poke'));
    const reply = await threshold('do', '--as', 'bo', `enter ${code}`);
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain(`poke ${code}`);
    expect(hall(reply)).toContain('ada');
    expect(hall(reply)).toContain('bo (you)');
  });

  it('who was there is then shown the newcomer', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter poke'));
    await threshold('do', '--as', 'bo', `enter ${code}`);
    const reply = await threshold('look', '--as', 'ada');
    expect(hall(reply)).toContain(`poke ${code}`);
    expect(hall(reply)).toContain('bo');
  });

  it('a code typed in small letters is that code', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter tables'));
    const reply = await threshold('do', '--as', 'bo', `enter ${code.toLowerCase()}`);
    expect(reply.code).toBe(0);
    expect(codeOf(reply)).toBe(code);
  });

  it('four letters that are no live Room’s code are refused, and the exit code is 1', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter poke'));
    const other = code === 'QQQQ' ? 'QQQX' : 'QQQQ';
    const reply = await threshold('do', '--as', 'bo', `enter ${other}`);
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain(other);
  });
});

describe('how many Rooms a Game has at once', () => {
  it('a Game that is one Room is entered by its id into the Room that is there', async () => {
    const { threshold } = world({ fixtures });
    const first = await threshold('do', '--as', 'ada', 'enter poke');
    const second = await threshold('do', '--as', 'bo', 'enter poke');
    expect(codeOf(second)).toBe(codeOf(first));
    expect(hall(second)).toContain('ada');
  });

  it('a Game of many Rooms opens a new one for each traveler who enters by its id', async () => {
    const { threshold } = world({ fixtures });
    const first = await threshold('do', '--as', 'ada', 'enter tables');
    const second = await threshold('do', '--as', 'bo', 'enter tables');
    expect(codeOf(second)).toMatch(/^[A-Z]{4}$/);
    expect(codeOf(second)).not.toBe(codeOf(first));
    expect(hall(second)).not.toContain('ada');
  });
});

describe('how long a Room is kept', () => {
  it('until empty: once the last traveler has left, its code is no Room', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter tables'));
    await threshold('do', '--as', 'ada', 'leave');
    const reply = await threshold('do', '--as', 'bo', `enter ${code}`);
    expect(reply.code).toBe(1);
    expect(hall(await threshold('look', '--as', 'bo'))).toContain('hub');
  });

  it('until empty: while somebody is still there, its code is that Room', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter tables'));
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'leave');
    const back = await threshold('do', '--as', 'ada', `enter ${code}`);
    expect(back.code).toBe(0);
    expect(hall(back)).toContain(`tables ${code} · here: bo · ada (you)`);
  });

  it('forever: its code is that Room after everyone has left', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter poke'));
    await threshold('do', '--as', 'ada', 'leave');
    const reply = await threshold('do', '--as', 'bo', `enter ${code}`);
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain(`poke ${code}`);
  });
});

describe('leave', () => {
  it('puts the traveler in the hall again, and the exit code is 0', async () => {
    const { threshold } = world({ fixtures });
    const hub = codeOf(await threshold('look', '--as', 'ada'));
    await threshold('do', '--as', 'ada', 'enter poke');
    const reply = await threshold('do', '--as', 'ada', 'leave');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain(`hub ${hub} · here: ada (you)`);
  });

  it('takes the traveler out of the Room: who stayed is no longer shown them', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter poke'));
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'leave');
    expect(hall(await threshold('look', '--as', 'bo'))).not.toContain('ada');
  });

  it('is no command in the hub: refused, and the exit code is 1', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'ada', 'leave');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('leave');
  });
});

describe('entering what is not there', () => {
  it('is refused in a line that names the word and the nearest Game id, and the exit code is 1', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'ada', 'enter nowhere');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('nowhere');
    expect(reply.lines[0]).toContain('did you mean poke?');
  });

  it('names the nearest Game id among those loaded: without poke, another', async () => {
    const { threshold } = world();
    const reply = await threshold('do', '--as', 'ada', 'enter trivai');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('did you mean trivia?');
  });

  it('leaves the traveler in the hub', async () => {
    const { threshold } = world({ fixtures });
    await threshold('do', '--as', 'ada', 'enter nowhere');
    expect(hall(await threshold('look', '--as', 'ada'))).toContain('hub');
  });

  it('a Game that did not load is a sealed door: refused with the code of its refusal, and the exit code is 1', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'ada', 'enter sealed-door');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('sealed-door');
    expect(reply.lines[0]).toContain('no-spine');
  });
});

describe('presence', () => {
  it('who enters a Room with a seat free is playing: named under here', async () => {
    const { threshold } = world({ fixtures });
    await threshold('do', '--as', 'ada', 'enter two-seats');
    const reply = await threshold('do', '--as', 'bo', 'enter two-seats');
    expect(hall(reply)).toContain('here: ada · bo (you)');
    expect(hall(reply)).not.toContain('watching');
  });

  it('who enters a Room whose seats are taken is watching: named under watching, and not under here', async () => {
    const { threshold } = world({ fixtures });
    await threshold('do', '--as', 'ada', 'enter two-seats');
    await threshold('do', '--as', 'bo', 'enter two-seats');
    const reply = await threshold('do', '--as', 'cy', 'enter two-seats');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('here: ada · bo · watching: cy (you)');
  });

  it('a seat that was left is free again: the next to enter plays', async () => {
    const { threshold } = world({ fixtures });
    await threshold('do', '--as', 'ada', 'enter two-seats');
    await threshold('do', '--as', 'bo', 'enter two-seats');
    await threshold('do', '--as', 'ada', 'leave');
    expect(hall(await threshold('do', '--as', 'cy', 'enter two-seats'))).toContain('here: bo · cy (you)');
  });
});

describe('a traveler enters to watch: the word watch after what they enter', () => {
  it('by a Room’s code, with seats free: named under watching and not under here, the last line is the command list, and the exit code is 0', async () => {
    const { threshold } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter poke'));
    const reply = await threshold('do', '--as', 'cy', `enter ${code} watch`);
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain(`poke ${code} · here: ada · watching: cy (you)`);
    expect(reply.lines.at(-1)).toMatch(/^commands: /);
  });

  it('by a Game’s id, into a Room nobody is in: nobody is named under here', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'cy', 'enter poke watch');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toMatch(/poke [A-Z]{4} · here: +· watching: cy \(you\)/);
  });

  it('the watcher takes no seat: of a Game with two seats, the two who come after both play', async () => {
    const { threshold } = world({ fixtures });
    await threshold('do', '--as', 'cy', 'enter two-seats watch');
    await threshold('do', '--as', 'ada', 'enter two-seats');
    const reply = await threshold('do', '--as', 'bo', 'enter two-seats');
    expect(hall(reply)).toContain('here: ada · bo (you) · watching: cy');
  });

  it('the word is watch whatever its case', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'cy', 'enter poke WATCH');
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('watching: cy (you)');
  });

  it('another word there is refused in one line that names the word, the word it could be and the form, the exit code is 1, and the traveler is still in the hub', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'cy', 'enter poke extra');
    const [refusal = '', commands = ''] = reply.lines[0]?.split(' · commands: ') ?? [];
    expect(reply.code).toBe(1);
    expect(reply.lines).toHaveLength(1);
    expect(refusal).toContain('"extra"');
    expect(refusal).toContain('did you mean watch?');
    expect(commands).toMatch(/enter <.+> \[<watch\|confirm>\]$/);
    expect(hall(await threshold('look', '--as', 'cy'))).toMatch(/hub [A-Z]{4} · here: cy \(you\)/);
  });

  it('a word after watch is one too many: refused, the exit code is 1, and the traveler is still in the hub', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'cy', 'enter poke watch closely');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('"closely"');
    expect(hall(await threshold('look', '--as', 'cy'))).toContain('hub');
  });

  it('the hub lists enter once, with what can be entered and the word watch as one that may be left out', async () => {
    const { threshold } = world({ games: [], fixtures: ['plain-hub', 'poke', 'tables'], settings: { hub: 'plain-hub' } });
    const reply = await threshold('look', '--as', 'ada');
    expect(reply.lines.at(-1)).toBe('commands: look · inventory · mailbox · door <poke|tables> · enter <poke|tables> [<watch|confirm>]');
  });

  it('a Room that is open is listed among what can be entered, by its code', async () => {
    const { threshold } = world({ games: [], fixtures: ['plain-hub', 'poke', 'tables'], settings: { hub: 'plain-hub' } });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter poke'));
    const reply = await threshold('look', '--as', 'bo');
    expect(reply.lines.at(-1)).toBe(`commands: look · inventory · mailbox · door <poke|tables|${code}> · enter <poke|tables|${code}> [<watch|confirm>]`);
  });
});

describe('a request that cannot be met where the traveler is', () => {
  const text = { kind: 'text', role: 'primary' } as const;

  it('enter sent from a Room, and leave sent from the hub, are refused as no command there', async () => {
    const session = await connect(world({ fixtures }).connect(), { name: 'ada', surface: text });
    const inHub = await session.request((seq) => ({ type: 'leave', seq }));
    await session.request((seq) => ({ type: 'enter', seq, to: 'poke', as: 'play' }));
    const inRoom = await session.request((seq) => ({ type: 'enter', seq, to: 'tables', as: 'play' }));
    expect([inHub.done.accepted, inHub.done.reason?.kind]).toEqual([false, 'no-such-command']);
    expect([inRoom.done.accepted, inRoom.done.reason?.kind]).toEqual([false, 'no-such-command']);
  });

  it('the code of the hub, entered from the hub, is refused: the traveler is there already', async () => {
    const { threshold } = world({ fixtures });
    const hub = codeOf(await threshold('look', '--as', 'ada'));
    const reply = await threshold('do', '--as', 'ada', `enter ${hub}`);
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('already');
  });

  it('a Game whose spine has no server half is refused in words that say so, and the exit code is 1', async () => {
    const { threshold } = world({ fixtures: ['wrote-vitality'] });
    const reply = await threshold('do', '--as', 'ada', 'enter wrote-vitality');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('cannot do that yet');
    expect(hall(await threshold('look', '--as', 'ada'))).toContain('hub');
  });
});

describe('what the Rooms keep goes through the store', () => {
  it('a Room that opens is kept under its code with its Game and its seed, and each traveler with the Room they are in', async () => {
    const { threshold, server } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter two-seats'));
    expect(server.store.get(`room/${code}`)).toMatchObject({ game: 'two-seats', keep: 'forever' });
    expect(server.store.get('traveler/ada')).toEqual({ room: code, presence: 'playing' });
  });

  it('a Room that ends is kept no longer', async () => {
    const { threshold, server } = world({ fixtures });
    const code = codeOf(await threshold('do', '--as', 'ada', 'enter tables'));
    await threshold('do', '--as', 'ada', 'leave');
    expect(server.store.keys(`room/${code}`)).toEqual([]);
    expect(server.store.keys('room/').length).toBeGreaterThan(0);
  });

  it('two Rooms of one seed draw different seeds for their own generators', async () => {
    const { threshold, server } = world({ fixtures });
    const first = codeOf(await threshold('do', '--as', 'ada', 'enter tables'));
    const second = codeOf(await threshold('do', '--as', 'bo', 'enter tables'));
    const seedOf = (code: string) => (server.store.get(`room/${code}`) as { seed: number }).seed;
    expect(seedOf(first)).not.toBe(seedOf(second));
  });

  it('the same server seed opens the same Rooms: the same codes and the same seeds', async () => {
    const [one, other] = [world({ fixtures, seed: 11 }), world({ fixtures, seed: 11 })];
    const codes = [codeOf(await one.threshold('do', '--as', 'ada', 'enter poke')), codeOf(await other.threshold('do', '--as', 'ada', 'enter poke'))];
    expect(codes[0]).toBe(codes[1]);
    expect(one.server.store.get(`room/${codes[0]}`)).toEqual(other.server.store.get(`room/${codes[1]}`));
  });
});

describe('the count of load diagnostics a joining client is told', () => {
  const notice = (reply: Reply) => reply.lines.filter((line) => /server notice/.test(line));

  it('a server with no diagnostic prints no line about them', async () => {
    const { threshold } = world({ games: [], fixtures: ['plain-hub', 'poke'], settings: { hub: 'plain-hub' } });
    const reply = await threshold('look', '--as', 'ada');
    expect(reply.code).toBe(0);
    expect(notice(reply)).toEqual([]);
  });

  it('one refused Game is one diagnostic: one line that counts it, before the view', async () => {
    const { threshold } = world({ games: [], fixtures: ['plain-hub', 'sealed-door'], settings: { hub: 'plain-hub' } });
    const reply = await threshold('look', '--as', 'ada');
    expect(notice(reply)).toEqual(['1 server notice']);
    expect(reply.lines[0]).toBe('1 server notice');
  });

  it('the line is printed with the view of an accepted command too', async () => {
    const { threshold } = world({ games: [], fixtures: ['plain-hub', 'sealed-door'], settings: { hub: 'plain-hub' } });
    expect(notice(await threshold('do', '--as', 'ada', 'look'))).toEqual(['1 server notice']);
  });
});

describe('the hub', () => {
  it('is the Room of the one Game that is not listed, and no door leads to it', async () => {
    const { threshold } = world({ fixtures });
    const reply = await threshold('do', '--as', 'ada', 'enter hub');
    expect(reply.code).toBe(1);
  });

  it('is the Game the setting hub names, where it names one', async () => {
    const { threshold } = world({ fixtures: ['plain-hub'], settings: { hub: 'plain-hub' } });
    expect(hall(await threshold('look', '--as', 'ada'))).toContain('plain-hub');
  });

  it('a server with two Games that are not listed, and no setting to say which, does not start', () => {
    expect(() => world({ fixtures: ['plain-hub'] })).toThrow(/hub/);
  });
});
