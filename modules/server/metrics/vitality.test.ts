import { describe, expect, it } from 'vitest';
import type { Applying } from '../dispatch/apply';
import eliminate from '../dispatch/effects/eliminate';
import type { Row } from '../dispatch/table';
import { vital } from './vitality';

/** What an effect is applied on, as far as a thing's own health reads it: the things of a Room, in a Game where health matters on three hearts. */
function ground(things: Row[]): Applying {
  const held = { things: new Map(things.map((row) => [row.id, row])) };
  return { held, thing: (id: unknown) => held.things.get(String(id)), sheet: { vital: true, ceiling: 3, entries: new Map() }, core: { eliminate: 'spectate' } } as unknown as Applying;
}

const troll = (): Row => ({ id: 'troll', kind: 'troll', name: 'troll', values: { health: 5 } });
const crate = (): Row => ({ id: 'crate', kind: 'crate', name: 'crate', values: {} });

describe("a thing's own health", () => {
  it("is hurt by an amount in the Game's units and never below none, and its record names whose health it is", () => {
    const on = ground([troll()]);
    expect(vital(on, 'troll', 2, false)).toMatchObject({ outcome: 'applied', reason: 'written', data: { who: 'troll', from: 5, to: 3 }, about: { who: 'troll' } });
    expect(vital(on, 'troll', 9, false)).toMatchObject({ outcome: 'applied', data: { from: 3, to: 0 } });
    expect(on.thing('troll')?.values.health).toBe(0);
  });

  it('is healed by an amount, and to no full, for it has none', () => {
    const on = ground([troll()]);
    expect(vital(on, 'troll', 1.5, true)).toMatchObject({ outcome: 'applied', data: { from: 5, to: 6.5 } });
    expect(vital(on, 'troll', 'full', true)).toMatchObject({ outcome: 'not-applicable', reason: 'no-full' });
    expect(on.thing('troll')?.values.health).toBe(6.5);
  });

  it('a thing with no health is left alone by a hurt, a heal and an eliminate, and stays in the Room', () => {
    const on = ground([crate()]);
    expect(vital(on, 'crate', 1, false)).toMatchObject({ outcome: 'not-applicable', reason: 'no-health' });
    expect(vital(on, 'crate', 1, true)).toMatchObject({ outcome: 'not-applicable', reason: 'no-health' });
    expect(eliminate({ effect: 'eliminate', target: 'crate' }, on)).toMatchObject({ outcome: 'not-applicable', reason: 'no-health' });
    expect(on.thing('crate')).toEqual(crate());
  });

  it('eliminate takes a thing that has health out of the Room, and what is not there is not applicable', () => {
    const on = ground([troll(), crate()]);
    expect(eliminate({ effect: 'eliminate', target: 'troll' }, on)).toMatchObject({ outcome: 'applied', reason: 'gone', data: { who: 'troll' }, about: { who: 'troll' } });
    expect(on.thing('troll')).toBeUndefined();
    expect(on.thing('crate')).toBeDefined();
    expect(eliminate({ effect: 'eliminate', target: 'troll' }, on)).toMatchObject({ outcome: 'not-applicable', reason: 'no-such-thing' });
  });

  it('an amount that is no number, or is below zero, fails and writes nothing', () => {
    const on = ground([troll()]);
    expect(vital(on, 'troll', 'lots', false)).toMatchObject({ outcome: 'failed', reason: 'wrong-type' });
    expect(vital(on, 'troll', -1, false)).toMatchObject({ outcome: 'failed', reason: 'wrong-type' });
    expect(vital(on, 'troll', 'full', false)).toMatchObject({ outcome: 'failed', reason: 'wrong-type' });
    expect(on.thing('troll')?.values.health).toBe(5);
  });
});
