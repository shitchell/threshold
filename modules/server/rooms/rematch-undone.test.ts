import { describe, expect, it } from 'vitest';
import { loaded, world } from '../../../tests/support/in-process';

/** A Room of one fixture Game that ada and bo have played to a result, on the real server through the real text client, and all the store keeps. */
async function resolved(fixture: string, plays: string[]) {
  const { threshold, server } = world({ games: ['hub'], fixtures: await loaded(`tests/fixtures/games/${fixture}`), settings: { followOnBudget: 20 } });
  const as = (name: string) => (typed: string) => threshold('do', '--as', name, typed);
  await as('ada')(`enter ${fixture}`);
  const code = (server.store.keys('room/').find((key) => (server.store.get(key) as { game?: string } | undefined)?.game === fixture) ?? '').slice('room/'.length);
  expect(code).toMatch(/^[A-Z]{4}$/);
  await as('bo')(`enter ${code}`);
  for (const typed of plays) expect((await as('ada')(typed)).code).toBe(0);
  const kept = () => Object.fromEntries(server.store.keys('').map((key) => [key, structuredClone(server.store.get(key))]));
  return { ada: as('ada'), code, kept };
}

describe('a rematch that did not happen is undone in the store as in the Room (G-04)', () => {
  it('a rematch whose unit runs away leaves all the store keeps as it was: the state of the Room, and what it keeps for each traveler', async () => {
    const { ada, code, kept } = await resolved('spin', ['disarm', 'mark', 'finish']);
    const before = kept();
    expect(before[`room/${code}/state`]).toEqual({ armed: false });

    const refused = await ada('rematch');

    expect(refused.code).toBe(1);
    expect(kept()).toEqual(before);
  });

  it("a rematch whose start the Game's own rule refuses leaves all the store keeps as it was", async () => {
    const { ada, code, kept } = await resolved('not-yet', ['open', 'start', 'point', 'finish']);
    const before = kept();
    expect(before[`room/${code}/state`]).toEqual({ open: true });

    const refused = await ada('rematch');

    expect(refused.code).toBe(1);
    expect(refused.lines.join(' ')).toContain('Not yet.');
    expect(kept()).toEqual(before);
  });
});
