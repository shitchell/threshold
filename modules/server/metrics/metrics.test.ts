import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { catalogue } from '../boot';
import { manualClock } from '../clock';
import { settings } from '../config';
import { tick, wait, type Unit } from '../dispatch';
import { defaults } from '../loader';
import { node } from '../node';
import { seeded } from '../random';
import { Rooms } from '../rooms';
import type { Traveler } from '../sessions';
import memoryStore from '../store/memory';
import { renew, status, type Line } from './index';

/** The hub, and the three fixture Games of the metrics' own tests: `tests/fixtures/games/vault`, `annex` and `halves`. */
const root = fileURLToPath(new URL('../../..', import.meta.url));
/** A Game of another chunk's tests, where a second traveler's entry never ends: it runs away, and is undone. */
const door = fileURLToPath(new URL('../../../tests/break/M1-14/door', import.meta.url));
/** A Game whose acts write what a traveler carries, one of them in a unit with no end: `tests/fixtures/paths/purse`. */
const purse = fileURLToPath(new URL('../../../tests/fixtures/paths/purse', import.meta.url));
const served = await catalogue({ games: ['hub'], fixtures: ['vault', 'annex', 'halves', door, purse] }, defaults);

/** A Realm that serves them, with the dispatcher's own way in. */
function realm(set: Record<string, unknown> = {}) {
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  for (const [name, value] of Object.entries(set)) at.state.set(name, value);
  const store = memoryStore();
  const rooms = new Rooms(at, served, seeded(7), store, manualClock());
  const arrive = (name: string): Traveler => {
    const traveler = { name };
    rooms.arrive(traveler);
    return traveler;
  };
  const enter = (who: Traveler, game: string) => {
    expect(rooms.enter(who, game, 'play', true)).toBeUndefined();
    return rooms.of(who);
  };
  const act = (who: Traveler, name: string): Unit => {
    const ended: Unit[] = [];
    rooms.act(who, { name }, (unit) => void ended.push(unit));
    expect(ended).toHaveLength(1);
    return ended[0] as Unit;
  };
  /** The lines of a traveler's own status block, where they are. */
  const lines = (who: Traveler): Line[] => status(rooms.of(who), who).flatMap((block) => (block as unknown as { lines: Line[] }).lines);
  /** What their status block holds for each metric, by its name. */
  const shown = (who: Traveler) => Object.fromEntries(lines(who).map((line) => [line.name, line.value]));
  return { rooms, store, arrive, enter, act, lines, shown };
}

describe('a write goes through the metric: its kind, and whose it is', () => {
  it('a spend from an empty budget fails, and the unit is refused for it', () => {
    const { arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    for (const left of [2, 1, 0]) expect(act(ada, 'spend').records[0]).toMatchObject({ outcome: 'applied', data: { metric: 'coins', to: left } });
    const unit = act(ada, 'spend');
    expect(unit.accepted).toBe(false);
    expect(unit.refusal).toMatchObject({ kind: 'effect', effect: 'add', data: { metric: 'coins', outcome: 'failed', reason: 'empty-budget' } });
    expect(shown(ada).coins).toBe(0);
  });

  it('a write to a metric the Game neither owns nor shares fails: a name it never declared', () => {
    const { arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    const unit = act(ada, 'typo');
    expect(unit.accepted).toBe(false);
    expect(unit.records.map(({ outcome, reason, data }) => [data.metric, outcome, reason])).toEqual([
      ['tally', 'applied', 'written'],
      ['glod', 'failed', 'not-yours'],
    ]);
    expect(shown(ada).tally).toBe(0);
  });

  it("a write to a metric the Game neither owns nor shares fails: another Game's own, by its full name", () => {
    const { rooms, arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'annex');
    expect(shown(ada)).toMatchObject({ keys: 0 });
    expect(rooms.leave(ada)).toBeUndefined();
    enter(ada, 'vault');
    const unit = act(ada, 'poach');
    expect(unit.accepted).toBe(false);
    expect(unit.refusal).toMatchObject({ kind: 'effect', effect: 'add', data: { metric: 'annex:keys', outcome: 'failed', reason: 'not-yours' } });
    expect(shown(ada).tally).toBe(0);
    expect(rooms.of(ada).carried.get('ada')).toMatchObject({ 'annex:keys': 0 });
  });

  it('a metric the Game owns is written, and one it shares', () => {
    const { arrive, enter, act } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    expect(act(ada, 'earn').records).toMatchObject([{ outcome: 'applied', reason: 'written', data: { who: 'ada', metric: 'gold', from: 0, to: 1 } }]);
    expect(act(ada, 'praise').accepted).toBe(true);
  });
});

describe('an amount that is not whole, written to the built-in score: the setting scoreFraction decides', () => {
  /** How an act of `halves` ended that the dispatcher refused: the effect that failed, its metric and why. */
  const failed = (unit: Unit) => {
    const { metric, reason } = (unit.refusal?.data ?? {}) as { metric?: string; reason?: string };
    return [unit.accepted, unit.refusal?.kind, unit.refusal?.effect, metric, reason];
  };

  it('kept, its default: score takes three and a half as it is, added or set, and nothing is rounded; a count the Game declares and a budget still refuse a fraction', () => {
    const { arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'halves');
    expect(act(ada, 'three').accepted).toBe(true);
    expect(act(ada, 'votes').records).toMatchObject([{ outcome: 'applied', reason: 'written', data: { who: 'ada', metric: 'score', from: 3, to: 6.5 } }]);
    expect(shown(ada).score).toBe(6.5);
    expect(act(ada, 'reset').records).toMatchObject([{ outcome: 'applied', reason: 'written', data: { metric: 'score', from: 6.5, to: 1.5 } }]);
    expect(failed(act(ada, 'chip'))).toEqual([false, 'effect', 'add', 'tally', 'not-whole']);
    expect(failed(act(ada, 'shave'))).toEqual([false, 'effect', 'add', 'coins', 'not-whole']);
    expect(shown(ada)).toMatchObject({ score: 1.5, tally: 0, coins: 3 });
  });

  it('refused: a fraction added to score or set as it fails as not-whole, as for every count, and score is as it was; a whole amount is written', () => {
    const { arrive, enter, act, shown } = realm({ scoreFraction: 'refused' });
    const ada = arrive('ada');
    enter(ada, 'halves');
    expect(act(ada, 'three').accepted).toBe(true);
    expect(failed(act(ada, 'votes'))).toEqual([false, 'effect', 'add', 'score', 'not-whole']);
    expect(failed(act(ada, 'reset'))).toEqual([false, 'effect', 'set', 'score', 'not-whole']);
    expect(failed(act(ada, 'chip'))).toEqual([false, 'effect', 'add', 'tally', 'not-whole']);
    expect(failed(act(ada, 'shave'))).toEqual([false, 'effect', 'add', 'coins', 'not-whole']);
    expect(shown(ada)).toMatchObject({ score: 3, tally: 0, coins: 3 });
    expect(act(ada, 'three').records).toMatchObject([{ outcome: 'applied', data: { metric: 'score', from: 3, to: 6 } }]);
  });
});

describe('scope decides where a value lives', () => {
  it('a game value is there on a second visit, and a room value starts afresh in a new Room', () => {
    const { rooms, arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    const first = enter(ada, 'vault');
    act(ada, 'earn');
    act(ada, 'count');
    expect(shown(ada)).toMatchObject({ gold: 1, tally: 1 });
    expect(rooms.leave(ada)).toBeUndefined();
    const second = enter(ada, 'vault');
    expect(second.code).not.toBe(first.code);
    expect(shown(ada)).toMatchObject({ gold: 1, tally: 0 });
  });

  it('a shared metric written in one Game reads the same in another, where name and kind both match', () => {
    const { rooms, arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    act(ada, 'praise');
    rooms.leave(ada);
    enter(ada, 'annex');
    expect(shown(ada)).toMatchObject({ renown: 2, luck: false });
    act(ada, 'bow');
    rooms.leave(ada);
    enter(ada, 'vault');
    expect(shown(ada)).toMatchObject({ renown: 3, luck: 5 });
  });

  it('what a traveler carries is theirs alone: another traveler in the same Room has their own', () => {
    const { arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    const bo = arrive('bo');
    const room = enter(ada, 'vault');
    expect(room.carried.has('bo')).toBe(false);
    act(ada, 'earn');
    expect(enter(bo, room.code)).toBe(room);
    expect(shown(ada).gold).toBe(1);
    expect(shown(bo).gold).toBe(0);
  });
});

describe('a batch applies whole or not at all, what a traveler carries included', () => {
  it('a kept value written before the effect that fails is as it was', () => {
    const { arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    act(ada, 'earn');
    const unit = act(ada, 'fumble');
    expect(unit.accepted).toBe(false);
    expect(unit.records[0]).toMatchObject({ outcome: 'applied', data: { metric: 'gold', from: 1, to: 2 } });
    expect(shown(ada).gold).toBe(1);
  });

  it('the command list, which is made of dry runs, moves no value', () => {
    const { rooms, arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    act(ada, 'earn');
    const before = shown(ada);
    const listed = rooms.commands(ada).commands.map((command) => command.name);
    expect(listed).toEqual(expect.arrayContaining(['earn', 'spend', 'bruise']));
    expect(listed).not.toContain('typo');
    rooms.commands(ada);
    expect(shown(ada)).toEqual(before);
  });
});

describe('health is stored on one scale and read in the Game\'s own', () => {
  it('three one-heart hits on three hearts leave exactly zero, in what is stored and in what is read', () => {
    const { rooms, arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    expect(shown(ada).health).toBe(3);
    const first = act(ada, 'bruise').records[0];
    expect(first).toMatchObject({ outcome: 'applied', data: { metric: 'health', from: 3 } });
    expect(first?.data.to).toBeCloseTo(2, 9);
    expect(rooms.of(ada).carried.get('ada')?.health).toBeCloseTo(200 / 3, 9);
    act(ada, 'bruise');
    act(ada, 'bruise');
    expect(rooms.of(ada).carried.get('ada')?.health).toBe(0);
    expect(shown(ada).health).toBe(0);
  });

  it('it is the traveler\'s one health: what the vault took is taken in the next Room of the vault too', () => {
    const { rooms, arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    act(ada, 'bruise');
    rooms.leave(ada);
    enter(ada, 'vault');
    expect(shown(ada).health).toBeCloseTo(2, 9);
  });
});

describe('the status block: one line per HUD module', () => {
  it('holds health, then each metric the Game declares in its order; score and height once something has written them', () => {
    const { arrive, enter, act, lines } = realm();
    const ada = arrive('ada');
    enter(ada, 'vault');
    expect(lines(ada).map((line) => line.name)).toEqual(['health', 'tally', 'gold', 'renown', 'luck', 'coins']);
    act(ada, 'measure');
    expect(lines(ada).at(-1)).toEqual({ name: 'height', value: 1.8, unit: 'length' });
    expect(lines(ada)[0]).toEqual({ name: 'health', value: 3, of: 3, decimals: 0 });
  });

  it('a Game where vitality is na has no health line, and the hub, which declares nothing, has no block', () => {
    const { arrive, enter, lines } = realm();
    const ada = arrive('ada');
    expect(lines(ada)).toEqual([]);
    enter(ada, 'annex');
    expect(lines(ada).map((line) => line.name)).toEqual(['renown', 'luck', 'keys']);
  });
});

describe('metricDecimals is read at the Room, each time a number is read', () => {
  it("a Room's own value, which its Game's Place does not hold, is the one its numbers follow from the moment it is set", () => {
    const { arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    const room = enter(ada, 'vault');
    expect(act(ada, 'bruise').records[0]).toMatchObject({ outcome: 'applied', data: { metric: 'health', from: 3, to: 2 } });
    expect(shown(ada).health).toBe(2);

    room.node.state.set('metricDecimals', -1);
    expect(shown(ada).health).toBe(1.9999999999999998);
    expect(act(ada, 'bruise').records[0]).toMatchObject({ outcome: 'applied', data: { metric: 'health', from: 1.9999999999999998 } });


    room.node.state.set('metricDecimals', 9);
    expect(shown(ada).health).toBe(1);
  });
});

describe('renew', () => {
  it('puts each metric marked renew: round back to its start, for every traveler, and leaves the others', () => {
    const { rooms, arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    const room = enter(ada, 'vault');
    act(ada, 'count');
    act(ada, 'spend');
    const coins = room.sheet.entries.get('coins');
    expect(coins).toBeDefined();
    const sheet = { ...room.sheet, entries: new Map([...room.sheet.entries].map(([name, entry]) => [name, name === 'coins' ? { ...entry, renew: 'round' as const } : entry])) };
    renew(sheet, room);
    expect(shown(ada)).toMatchObject({ coins: 3, tally: 1 });
    expect(rooms.of(ada)).toBe(room);
  });
});

describe('the registry is rebuilt at boot from the Games that loaded', () => {
  it('holds the built-ins and what each Game declares, a shared metric once for each kind asked for', () => {
    const { rooms } = realm();
    expect(rooms.metrics.all().map(({ id }) => id)).toEqual(
      expect.arrayContaining(['health', 'height', 'score', 'vault:tally', 'vault:gold', 'vault:coins', 'shared/renown/count', 'shared/luck/count', 'shared/luck/flag', 'annex:keys']),
    );
    expect(rooms.metrics.all().filter(({ id }) => id === 'shared/renown/count')).toHaveLength(1);
  });
});

describe('an entry is a unit too: one that is undone leaves what the traveler carries where it was', () => {
  it('after an entry that ran away the traveler is in the hub with every value they carried, and the Room holds nothing of theirs', () => {
    const { rooms, arrive, enter, act, shown } = realm({ followOnBudget: 20 });
    const ada = arrive('ada');
    enter(ada, 'vault');
    act(ada, 'earn');
    act(ada, 'bruise');
    rooms.leave(ada);
    const before = structuredClone(rooms.hub.carried.get('ada'));
    expect(before).toMatchObject({ 'vault:gold': 1 });
    const zed = arrive('zed');
    const room = enter(zed, 'door');

    expect(rooms.enter(ada, room.code, 'play', true)).toMatchObject({ kind: 'runaway' });
    expect(rooms.of(ada)).toBe(rooms.hub);
    expect(rooms.hub.carried.get('ada')).toEqual(before);
    expect(room.carried.has('ada')).toBe(false);
    expect([...room.carried.keys()]).toEqual(['zed']);
    enter(ada, 'vault');
    expect(shown(ada)).toMatchObject({ gold: 1 });
  });
});

describe('an act and a tick are units too: one that is undone leaves what each traveler carries where it was', () => {
  it('an act that runs away is undone with what it had written: the gold and the health its traveler carries are what they were, in the Room and when they leave it', () => {
    const { rooms, arrive, enter, act, shown } = realm();
    const ada = arrive('ada');
    const room = enter(ada, 'purse');
    act(ada, 'earn');
    const before = { shown: shown(ada), carried: structuredClone(room.carried) };
    expect(before.shown).toMatchObject({ gold: 1, health: 3 });

    const unit = act(ada, 'spin');
    expect(unit.refusal).toMatchObject({ kind: 'runaway' });
    expect(unit.records.slice(0, 2)).toMatchObject([{ outcome: 'applied', data: { metric: 'gold', to: 2 } }, { outcome: 'applied', data: { metric: 'health', to: expect.closeTo(2, 5) } }]);
    expect({ shown: shown(ada), carried: room.carried }).toEqual(before);
    expect(rooms.leave(ada)).toBeUndefined();
    expect(rooms.hub.carried.get('ada')).toEqual(before.carried.get('ada'));
  });

  it('a tick that runs away is undone whole: the gold an act of it had written for one traveler is taken back with what the act with no end wrote for the other, and the store holds what it held', () => {
    const { rooms, store, arrive, enter, act, shown } = realm();
    const [ada, bo] = [arrive('ada'), arrive('bo')];
    const room = enter(ada, 'purse');
    expect(enter(bo, room.code)).toBe(room);
    act(ada, 'earn');
    act(bo, 'earn');
    /** What each of them is shown as their own, what the Room holds of what they carry, and everything the store keeps. */
    const held = () => ({ ada: shown(ada), bo: shown(bo), carried: structuredClone(room.carried), kept: store.keys('').map((key) => [key, store.get(key)]) });
    const before = held();
    expect([before.ada, before.bo]).toMatchObject([{ gold: 1, health: 3 }, { gold: 1, health: 3 }]);

    const ended: Unit[] = [];
    wait(room, { name: 'earn', who: ada }, (unit) => void ended.push(unit));
    wait(room, { name: 'spin', who: bo }, (unit) => void ended.push(unit));
    tick(room, store);
    expect(ended.map((unit) => `${unit.who} ${unit.action} ${unit.refusal?.kind}`)).toEqual(['ada earn runaway', 'bo spin runaway']);
    expect(ended[0]?.records[0]).toMatchObject({ outcome: 'applied', data: { metric: 'gold', to: 2 } });
    expect(held()).toEqual(before);
    expect(rooms.of(ada)).toBe(room);
  });
});

describe('a Game declares only what can be declared', () => {
  it('one that declares health does not load: threshold check refuses it as bad-shape and says health is built in', () => {
    const reply = spawnSync('bin/threshold', ['check', 'tests/fixtures/paths/declares-health'], { cwd: root, encoding: 'utf8' });
    expect(reply.status).toBe(1);
    expect(`${reply.stdout}${reply.stderr}`).toContain('declares-health · REFUSED bad-shape · metrics.health: health is built in');
  });
});
