import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { travelerId } from '../../shared/ids';
import { matched } from '../../text/send';
import { catalogue } from '../boot';
import { manualClock } from '../clock';
import { settings } from '../config';
import { defaults } from '../loader';
import { node } from '../node';
import { seeded } from '../random';
import type { Traveler } from '../sessions';
import memoryStore from '../store/memory';
import { Rooms } from './index';

const served = await catalogue({ games: ['hub'], fixtures: [fileURLToPath(new URL('../../../tests/fixtures/games/gallery', import.meta.url))] }, defaults);

/**
 * A Realm that serves the fixture Game `gallery`, where a lantern lies beside the travelers: `point` is aimed at
 * anything there and `wave` at a traveler alone. `typed` is a line as the text client matches it against the list its
 * sender is sent now: what would go out as an act.
 */
function realm() {
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  const rooms = new Rooms(at, served, seeded(7), memoryStore(), manualClock());
  const enter = (name: string, code = 'gallery'): Traveler => {
    const traveler = { name };
    rooms.arrive(traveler);
    expect(rooms.enter(traveler, code, 'play')).toBeUndefined();
    return traveler;
  };
  const slot = (who: Traveler, command: string) => rooms.commands(who).commands.find(({ name }) => name === command)?.slots[0];
  const typed = (who: Traveler, line: string) => matched(line, rooms.commands(who));
  return { rooms, enter, slot, typed };
}

const point = (target: string) => ({ act: { name: 'point', target } });

describe('the setting partOfAName, as a command list made at a Room carries it', () => {
  it('marks the slot that takes a traveler and a thing, and no slot of travelers alone: there a part of a name is sent as it was typed, for the server to refuse', () => {
    const { rooms, enter, slot, typed } = realm();
    const ada = enter('ada');
    enter('bo', rooms.of(ada).code);

    expect(slot(ada, 'point')).toMatchObject({ slot: 'target', wholeNames: true });
    expect(slot(ada, 'wave')).toMatchObject({ slot: 'target' });
    expect(slot(ada, 'wave')).not.toHaveProperty('wholeNames');
    expect(typed(ada, 'point b')).toEqual(point('b'));
    expect(typed(ada, 'point bo')).toEqual(point(travelerId('bo')));
    expect(typed(ada, 'wave b')).toEqual({ act: { name: 'wave', target: travelerId('bo') } });
  });

  it("is read at the Room, each time a list is made there: a Room's own value is the one its next list follows, and the list of another Room of the same Game follows its own", () => {
    const { rooms, enter, slot, typed } = realm();
    const ada = enter('ada');
    const room = rooms.of(ada);
    enter('bo', room.code);
    const cy = enter('cy');
    const other = rooms.of(cy);
    enter('di', other.code);
    expect(other).not.toBe(room);
    expect(typed(ada, 'point b')).toEqual(point('b'));
    expect(typed(cy, 'point d')).toEqual(point('d'));

    room.node.state.set('partOfAName', 'traveler');
    expect(slot(ada, 'point')).not.toHaveProperty('wholeNames');
    expect(typed(ada, 'point b')).toEqual(point(travelerId('bo')));
    expect(slot(cy, 'point')).toMatchObject({ wholeNames: true });
    expect(typed(cy, 'point d')).toEqual(point('d'));

    room.node.state.set('partOfAName', 'nobody');
    other.node.state.set('partOfAName', 'traveler');
    expect(typed(ada, 'point b')).toEqual(point('b'));
    expect(typed(cy, 'point d')).toEqual(point(travelerId('di')));
  });

  it('is carried by the commands that are hidden too, each refused now: the line of one is matched as a listed one is', () => {
    const { rooms, enter } = realm();
    const ada = enter('ada');
    enter('bo', rooms.of(ada).code);
    const { commands, hidden = [] } = rooms.commands(ada);
    const all = [...commands, ...hidden];
    const both = all.flatMap(({ slots }) => slots).filter(({ options = [] }) => options.some(({ id }) => id === travelerId('bo')) && options.some(({ id }) => id.startsWith('lantern')));

    expect(both.length).toBeGreaterThan(0);
    expect(both.every((each) => each.wholeNames === true)).toBe(true);
  });
});
