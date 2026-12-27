import { describe, expect, it } from 'vitest';
import { loaded, world } from '../support/in-process';

/**
 * Break, M1-11: the fourth Check line, "`once` applies once per Room and `onceEach` once per traveler", with the
 * Game `tests/break/M1-11/places`. The contract says of `fx.once` that it "applies the first time this rule reaches
 * it in the Room, and never again". The dispatcher knows a `once` by the rule and the place it has in the list the
 * rule answered with (`actions.cheer.1`), and a rule's list is made anew for every act:
 *
 * - `cheer` gives a point to each traveler who plays and then, once, says a line. Its list is as long as the Room
 *   is full, so the `once` stands one place further when a second traveler has entered, and applies again.
 * - `climb` writes one of two `once`s at the same place, by the score. The second is taken for the first, which is
 *   spent, and it never applies. `stride` is the same with `onceEach`.
 *
 * The chunk's result names the place as what `once` remembers, and says it matters only when a rule is edited and
 * Rooms outlive a restart. Both Games here change nothing but who is in the Room and what the score is.
 */

const places = 'tests/break/M1-11/places';

describe('a `once` is the `once` its rule wrote, wherever the list puts it', () => {
  it('behind a list that grows with the Room, a `once` applies once in the Room: not again when a second traveler has entered', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(places) });
    await threshold('do', '--as', 'ada', 'enter places');
    const alone = await threshold('do', '--as', 'ada', 'cheer');
    await threshold('do', '--as', 'bo', 'enter places');
    const joined = await threshold('do', '--as', 'ada', 'cheer');

    expect(alone.lines).toContain('The first cheer of this Room.');
    expect(joined.code).toBe(0);
    expect(joined.lines).toContain('bo: score 0 → 1');
    expect(joined.lines).not.toContain('The first cheer of this Room.');
  });

  it('two `once`s that take the same place, one or the other by the score: each applies the first time its rule reaches it', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(places) });
    await threshold('do', '--as', 'ada', 'enter places');
    const first = await threshold('do', '--as', 'ada', 'climb');
    const second = await threshold('do', '--as', 'ada', 'climb');
    const third = await threshold('do', '--as', 'ada', 'climb');

    expect(first.lines).toContain('The first step of this Room.');
    expect(second.lines).not.toContain('The first step of this Room.');
    expect(third.lines).toContain('score 2 → 3');
    expect(third.lines).toContain('ada is the first to three.');
  });

  it('two `onceEach`s that take the same place: each applies the first time its rule reaches it for that traveler', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(places) });
    await threshold('do', '--as', 'ada', 'enter places');
    const first = await threshold('do', '--as', 'ada', 'stride');
    await threshold('do', '--as', 'ada', 'stride');
    const third = await threshold('do', '--as', 'ada', 'stride');

    expect(first.lines).toContain('Welcome, ada.');
    expect(third.lines).toContain('score 2 → 3');
    expect(third.lines).toContain('ada has reached three.');
  });
});
