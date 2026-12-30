import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { catalogue } from '../boot';
import { manualClock } from '../clock';
import { settings } from '../config';
import { defaults } from '../loader';
import { node } from '../node';
import { seeded } from '../random';
import { Rooms } from '../rooms';
import type { Traveler } from '../sessions';
import memoryStore from '../store/memory';
import { seen } from './batch';
import { context } from './context';

const served = await catalogue({ games: ['hub'], fixtures: [fileURLToPath(new URL('../../../tests/fixtures/games/round-tips', import.meta.url))] }, defaults);

/** A Room of the fixture Game `round-tips` with these travelers in it, in this seat order. Where there are two or more the first of them has started it: its poll has laid three cards, things of the Room that are no travelers. */
function seated(...names: string[]) {
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  const rooms = new Rooms(at, served, seeded(7), memoryStore(), manualClock());
  const enter = (name: string, code: string): Traveler => {
    const traveler = { name };
    rooms.arrive(traveler);
    expect(rooms.enter(traveler, code, 'play')).toBeUndefined();
    return traveler;
  };
  const [first = '', ...rest] = names;
  const starter = enter(first, 'round-tips');
  const room = rooms.of(starter);
  for (const name of rest) enter(name, room.code);
  if (rest.length > 0) rooms.act(starter, { name: 'start' }, () => undefined);
  const cards = [...room.things.values()].filter((row) => row.kind === 'card').map((row) => row.id);
  expect(cards).toHaveLength(rest.length > 0 ? 3 : 0);
  return { read: (about: { who?: string; target?: string }) => context(room, seen(room), about), cards };
}

describe('the opponent of a thing, as a rule reads it', () => {
  it('is the next seat, and after the last seat the first, in a Room that holds things that are no travelers', () => {
    const { read } = seated('ada', 'bo', 'cy');

    expect(read({ who: 'ada' }).who.opponent.id).toBe('bo');
    expect(read({ who: 'bo' }).who.opponent.id).toBe('cy');
    expect(read({ who: 'cy' }).who.opponent.id).toBe('ada');
  });

  it('is the other seat where there are two', () => {
    const { read } = seated('x', 'y');

    expect(read({ who: 'x' }).who.opponent.id).toBe('y');
    expect(read({ who: 'y' }).who.opponent.id).toBe('x');
  });

  it('is nothing where there is one seat', () => {
    const { read } = seated('ada');

    expect(read({ who: 'ada' }).who.kind).toBe('traveler');
    expect(read({ who: 'ada' }).who.opponent.kind).toBe('nothing');
  });

  it('is nothing for a thing that has no seat: a card', () => {
    const { read, cards } = seated('ada', 'bo');

    for (const card of cards) {
      const { target } = read({ who: 'ada', target: card });
      expect(target.kind).toBe('card');
      expect(target.opponent.kind).toBe('nothing');
    }
  });
});
