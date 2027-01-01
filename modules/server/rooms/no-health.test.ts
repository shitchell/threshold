import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loaded, world } from '../../../tests/support/in-process';
import { catalogue } from '../boot';
import { manualClock } from '../clock';
import { settings } from '../config';
import { defaults } from '../loader';
import { node } from '../node';
import { seeded } from '../random';
import type { Traveler } from '../sessions';
import memoryStore from '../store/memory';
import { Rooms, type Room } from './index';

const fixture = (id: string) => fileURLToPath(new URL(`../../../tests/fixtures/games/${id}`, import.meta.url));
const served = await catalogue({ games: ['hub'], fixtures: ['hearth', 'infirmary', 'brittle'].map(fixture) }, defaults);

/**
 * A Realm that serves three fixture Games of real health: `hearth`, where a traveler loses it; `infirmary`, a lobby
 * that can be played again; and `brittle`, whose `on.enter` throws once somebody has said `crack`. In the last two,
 * one who is put out keeps their seat and is offered no `bruise`. `spent` is a traveler who has no health left, and
 * `kept` is all the store keeps, read by its own keys.
 */
function realm() {
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  const store = memoryStore();
  const rooms = new Rooms(at, served, seeded(7), store, manualClock());
  const kept = () => Object.fromEntries(store.keys('').map((key) => [key, structuredClone(store.get(key))]));
  const does = (who: Traveler, ...names: string[]) => {
    for (const name of names) {
      let accepted = false;
      rooms.act(who, { name }, (unit) => void (accepted = unit.accepted));
      expect(accepted, `${who.name}: ${name}`).toBe(true);
    }
  };
  const enter = (name: string, to: string): Traveler => {
    const traveler = { name };
    rooms.arrive(traveler);
    expect(rooms.enter(traveler, to, 'play')).toBeUndefined();
    return traveler;
  };
  const spent = (name: string): Traveler => {
    const traveler = enter(name, 'hearth');
    does(traveler, 'bruise', 'bruise', 'bruise', 'bruise');
    expect(rooms.leave(traveler)).toBeUndefined();
    return traveler;
  };
  const comes = (who: Traveler, room: Room) => expect(rooms.enter(who, room.code, 'play', true)).toBeUndefined();
  const can = (who: Traveler, command: string) => rooms.commands(who).commands.some(({ name }) => name === command);
  const offered = (who: Traveler) => can(who, 'bruise');
  return { rooms, kept, does, enter, spent, comes, can, offered };
}

describe('the setting noHealthWhenPlayBegins, as a Room that plays again reads it', () => {
  it("is read at the Room, each time its play begins again: a Room's own value is the one its next rematch follows, and another Room of the same Game follows its own", () => {
    const { rooms, does, enter, spent, comes, offered } = realm();
    const bo = enter('bo', 'infirmary');
    const cy = enter('cy', 'infirmary');
    const [one, two] = [rooms.of(bo), rooms.of(cy)];
    expect(two).not.toBe(one);
    const [ada, di] = [spent('ada'), spent('di')];
    comes(ada, one);
    comes(di, two);
    expect([offered(ada), offered(di)]).toEqual([false, false]);

    two.node.state.set('noHealthWhenPlayBegins', 'play');
    does(bo, 'start', 'finish', 'rematch');
    does(cy, 'start', 'finish', 'rematch');
    expect([offered(ada), offered(di)]).toEqual([false, true]);

    one.node.state.set('noHealthWhenPlayBegins', 'play');
    two.node.state.set('noHealthWhenPlayBegins', 'eliminate');
    does(bo, 'finish', 'rematch');
    does(cy, 'finish', 'rematch');
    expect([offered(ada), offered(di)]).toEqual([true, false]);
    expect([offered(bo), offered(cy)]).toEqual([true, true]);
  });
});

describe('a rematch that did not happen, in a Room that holds travelers at no health (G-04)', () => {
  it('is undone whole where what it raises about them runs away: the Room is resolved as it was and offers rematch again, the store keeps what it kept, and the rematch said next puts each of them out', () => {
    const { rooms, kept, does, enter, spent, comes, can, offered } = realm();
    const cy = enter('cy', 'infirmary');
    const room = rooms.of(cy);
    const [ada, di] = [spent('ada'), spent('di')];
    comes(ada, room);
    comes(di, room);
    does(cy, 'start', 'finish');
    const before = kept();

    room.node.state.set('followOnBudget', 1);
    let refusal: string | undefined;
    rooms.act(cy, { name: 'rematch' }, (unit) => void (refusal = unit.refusal?.kind));

    expect(refusal).toBe('runaway');
    expect(kept()).toEqual(before);
    expect([can(cy, 'rematch'), can(cy, 'bruise'), offered(ada), offered(di)]).toEqual([true, false, false, false]);

    room.node.state.set('followOnBudget', 2);
    does(cy, 'rematch');
    expect([can(cy, 'rematch'), can(cy, 'bruise'), offered(ada), offered(di)]).toEqual([false, true, false, false]);
  });
});

describe('the setting triggersWhenEnterRefused, as an entry whose on.enter throws reads it', () => {
  it("is read at the Room, at each such entry: under the Room's own value `skipped` one who comes in at no health plays on, and once it is `checked` again the next entry puts them out", () => {
    const { rooms, does, enter, spent, comes, offered } = realm();
    const bo = enter('bo', 'brittle');
    const room = rooms.of(bo);
    does(bo, 'crack');
    const ada = spent('ada');

    room.node.state.set('triggersWhenEnterRefused', 'skipped');
    comes(ada, room);
    expect(rooms.of(ada)).toBe(room);
    expect(offered(ada)).toBe(true);
    expect(rooms.leave(ada)).toBeUndefined();

    room.node.state.set('triggersWhenEnterRefused', 'checked');
    comes(ada, room);
    expect(rooms.of(ada)).toBe(room);
    expect(offered(ada)).toBe(false);
    expect(offered(bo)).toBe(true);
  });
});

describe('an entry whose on.enter throws, as threshold inspect log shows its unit', () => {
  it('keeps two actions of one unit: the `enter` that was refused, with nothing raised under it, and after it what the entry raised all the same — the trigger built in with vitality, true on entry, and the elimination', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded('tests/fixtures/games/hearth', 'tests/fixtures/games/brittle') });
    const as = (name: string) => async (typed: string) => expect((await threshold('do', '--as', name, typed)).code, `${name}: ${typed}`).toBe(0);
    for (const typed of ['enter hearth', 'bruise', 'bruise', 'bruise', 'bruise', 'leave']) await as('ada')(typed);
    await as('bo')('enter brittle');
    await as('bo')('crack');
    await as('ada')('enter brittle confirm');

    const room = (await threshold('inspect', 'room')).lines.find((line) => line.includes('brittle')) ?? '';
    const code = /\b[A-Z]{4}\b/.exec(room)?.[0] ?? '';
    const log = (await threshold('inspect', 'log', code, '--last', '2')).lines;
    const refused = log.findIndex((line) => line.includes('ada enter → refused: rule-broke'));
    const raised = log.findIndex((line) => line.includes('ada enter → accepted'));

    expect(refused).toBeGreaterThanOrEqual(0);
    expect(raised).toBe(refused + 1);
    expect(log[raised + 1]).toMatch(/raise eliminate ada\s+applied\s+true-on-entry · core\.vitality/);
    expect(log[raised + 2]).toMatch(/eliminate ada\s+applied\s+watches · core\.eliminate/);
  });
});
