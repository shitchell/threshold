import { describe, expect, it } from 'vitest';
import { travelerId } from '../../shared/ids';
import { hall, world, type Reply } from '../../../tests/support/in-process';

/** The four-letter code of the Room a reply shows. */
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(hall(reply))?.[1] ?? '';
const text = (reply: Reply) => reply.lines.join('\n');

/** The line of a traveler among what `inspect room` printed. */
const lineOf = (lines: string[], name: string) => lines.find((line) => new RegExp(`^ +${name} `).test(line)) ?? '';

/**
 * The real server with `whirl` for its hub and `kept` behind a door, and ada landed in the hub: greeted and counted,
 * for the hub is not armed yet. `held` is what the server then holds: the count of the hub's units, the line of each
 * traveler `inspect room` prints of the hub, and everything the store keeps. The budget is 20 follow-ons, so that a
 * unit with no end is undone in a moment.
 */
async function hub() {
  const { threshold, server } = world({ games: [], fixtures: ['whirl', 'kept'], settings: { followOnBudget: 20 } });
  const code = codeOf(await threshold('look', '--as', 'ada'));
  const held = async () => {
    const [first = '', ...travelers] = (await threshold('inspect', 'room', code)).lines;
    return { rev: Number(/ · r(\d+) · /.exec(first)?.[1]), travelers, store: Object.fromEntries(server.store.keys('').map((key) => [key, server.store.get(key)])) };
  };
  return { threshold, code, held };
}

describe('a landing in the hub is one unit: where it runs away, all that its rules did is undone, and the landing stands (G-04)', () => {
  it('a landing that is kept shows in every place the tests below look: the greeting, the count, the state, two units more, and the row the store keeps', async () => {
    const { threshold, code, held } = await hub();
    const before = await held();
    const landed = await threshold('look', '--as', 'bo');
    const after = await held();

    expect(text(landed)).toContain('bo is greeted.');
    expect(lineOf(after.travelers, 'bo')).toMatch(/playing · visits 1$/);
    expect(before.store[`room/${code}/state`]).toEqual({ armed: false, landed: 1 });
    expect(after.store[`room/${code}/state`]).toEqual({ armed: false, landed: 2 });
    expect(after.store[`room/${code}/thing/${travelerId('bo')}`]).toEqual({ visits: 1 });
    expect(after.rev).toBe(before.rev + 2);
  });

  it('at first contact: bo is in the hub with his seat as a seat is made, and the hub and the store hold nothing else that they did not hold before', async () => {
    const { threshold, code, held } = await hub();
    await threshold('do', '--as', 'ada', 'arm');
    const before = await held();
    const landed = await threshold('look', '--as', 'bo');
    const after = await held();

    expect(landed.code).toBe(0);
    expect(text(landed)).not.toContain('is greeted');
    expect(hall(landed)).toMatch(/here: ada · bo \(you\)$/);
    expect(lineOf(after.travelers, 'bo')).toMatch(/playing · visits 0$/);
    expect(after.travelers.filter((line) => line !== lineOf(after.travelers, 'bo'))).toEqual(before.travelers);
    expect(after.rev).toBe(before.rev + 1);
    expect(before.store[`room/${code}/state`]).toEqual({ armed: true, landed: 1 });
    expect(after.store).toEqual({ ...before.store, 'traveler/bo': { room: code, presence: 'playing' } });
    expect(text(await threshold('look', '--as', 'ada'))).not.toContain('is greeted');
  });

  it('back from a Room: ada has left it, whatever the hub’s rules did, and is in the hub as she was when she went from it', async () => {
    const { threshold, code, held } = await hub();
    await threshold('do', '--as', 'ada', 'arm');
    const was = lineOf((await held()).travelers, 'ada');
    const room = codeOf(await threshold('do', '--as', 'ada', 'enter kept'));
    const before = await held();
    const left = await threshold('do', '--as', 'ada', 'leave');
    const after = await held();
    const ofHub = (store: Record<string, unknown>) => Object.fromEntries(Object.entries(store).filter(([key]) => !key.startsWith(`room/${room}`)));

    expect(left.code).toBe(0);
    expect(left.lines).toContain('ada waves goodbye.');
    expect(text(left)).not.toContain('is greeted');
    expect(hall(left)).toMatch(new RegExp(`whirl ${code} · here: ada \\(you\\)$`));
    expect(was).toMatch(/playing · visits 1$/);
    expect(after.travelers).toEqual([was]);
    expect(after.rev).toBe(before.rev + 1);
    expect(before.store['traveler/ada']).toEqual({ room, presence: 'playing' });
    expect(ofHub(after.store)).toEqual({ ...ofHub(before.store), 'traveler/ada': { room: code, presence: 'playing' } });
  });
});
