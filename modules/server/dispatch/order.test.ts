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
import { own, project } from '../surfaces';
import { tick, wait, type Unit } from './index';

const folder = (name: string) => fileURLToPath(new URL(`../../../tests/fixtures/paths/${name}`, import.meta.url));
/** Two Games of the same rules: a Room of `duel` judges a tick's actions against the state at its start, one of `duel-arrival` each against what the one before left. */
const served = await catalogue({ games: ['hub'], fixtures: [folder('duel'), folder('duel-arrival')] }, defaults);

/** A Realm with these travelers in one Room of the Game, seated in the order named, and the dispatcher's own way in: an act that waits, and the tick. */
function realm(game: 'duel' | 'duel-arrival', ...names: string[]) {
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  const store = memoryStore();
  const rooms = new Rooms(at, served, seeded(7), store, manualClock());
  const travelers = new Map<string, Traveler>();
  for (const name of names) {
    const traveler = { name };
    const [first] = travelers.values();
    rooms.arrive(traveler);
    expect(rooms.enter(traveler, first === undefined ? game : rooms.of(first).code, 'play')).toBeUndefined();
    travelers.set(name, traveler);
  }
  const who = (name: string) => travelers.get(name) as Traveler;
  const room = rooms.of(who(names[0] ?? ''));

  /** An act of a traveler joins the Room's queue and waits for the tick: the list holds how it ended, once it has. */
  const waits = (name: string, action: string): Unit[] => {
    const ended: Unit[] = [];
    wait(room, { name: action, who: who(name) }, (unit) => void ended.push(unit));
    return ended;
  };
  /** The values a traveler is shown as their own, by name. */
  const shown = (name: string): Record<string, unknown> =>
    Object.fromEntries(project(rooms.of(who(name)), own(who(name))).view().blocks.flatMap((block) => (block.kind === 'status' ? (block as unknown as { lines: { name: string; value: unknown }[] }).lines.map(({ name: metric, value }) => [metric, value]) : [])));
  return { rooms, room, store, who, waits, shown };
}

/** What a unit said, in order. */
const said = (unit: Unit | undefined) => (unit?.records ?? []).flatMap((record) => (record.effect === 'say' ? [record.data.text] : []));
/** Who each unit was about and what it was, in the order they ran. */
const order = (units: Unit[]) => units.map((unit) => `${unit.who} ${unit.action}`);

describe('room.judge says what a unit is, and what its rules see', () => {
  it('under tick-start two travelers each put the other out in one unit, and both are out', () => {
    const { room, store, waits, shown } = realm('duel', 'ada', 'bo');
    const [ada, bo] = [waits('ada', 'shoot'), waits('bo', 'shoot')];
    expect([ada, bo]).toEqual([[], []]);
    tick(room, store);
    expect([ada[0]?.accepted, bo[0]?.accepted]).toEqual([true, true]);
    expect(ada[0]?.rev).toBe(bo[0]?.rev);
    expect([shown('ada').out, shown('bo').out]).toEqual([true, true]);
  });

  it('under arrival the second act is refused: who was put out first shoots nobody', () => {
    const { room, store, waits, shown } = realm('duel-arrival', 'ada', 'bo');
    const [ada, bo] = [waits('ada', 'shoot'), waits('bo', 'shoot')];
    tick(room, store);
    expect([ada[0]?.accepted, bo[0]?.accepted]).toEqual([true, false]);
    expect(bo[0]?.refusal?.kind).toBe('not-now');
    expect([shown('ada').out, shown('bo').out]).toEqual([false, true]);
  });

  it('a contested thing goes to one of them: both lists apply in order to the one real state, and the second finds it gone', () => {
    const { room, store, waits, shown } = realm('duel', 'ada', 'bo');
    const [ada, bo] = [waits('ada', 'grab'), waits('bo', 'grab')];
    tick(room, store);
    expect([ada[0]?.accepted, bo[0]?.accepted]).toEqual([true, true]);
    expect(bo[0]?.records.map((record) => record.outcome)).toEqual(['not-applicable']);
    expect([shown('ada').score, shown('bo').score]).toEqual([1, undefined]);
  });

  it('under tick-start the follow-ons run after all of the tick’s actions; under arrival each runs after its own', () => {
    const ticked = realm('duel', 'ada', 'bo');
    const [ada, bo] = [ticked.waits('ada', 'call'), ticked.waits('bo', 'call')];
    tick(ticked.room, ticked.store);
    expect([said(ada[0]), said(bo[0])]).toEqual([['echo 1 1'], ['echo 1 1']]);

    const arriving = realm('duel-arrival', 'ada', 'bo');
    const [first, second] = [arriving.waits('ada', 'call'), arriving.waits('bo', 'call')];
    tick(arriving.room, arriving.store);
    expect([said(first[0]), said(second[0])]).toEqual([['echo 1 0'], ['echo 1 1']]);
  });

  it('an action of a tick that is refused is refused alone: nothing of it stays, and the rest of the tick does', () => {
    const { room, store, waits, shown } = realm('duel', 'ada', 'bo');
    const [ada, bo] = [waits('ada', 'fail'), waits('bo', 'grab')];
    tick(room, store);
    expect([ada[0]?.accepted, bo[0]?.accepted]).toEqual([false, true]);
    expect(ada[0]?.refusal?.words).toBe('Not like that.');
    expect([shown('ada').score, shown('bo').score]).toEqual([undefined, 1]);
  });
});

describe('what the world raises in a tick', () => {
  it('runs after the travelers’ own actions, in seat order, and the rotation moves one seat per tick', () => {
    const { room, store, who, waits } = realm('duel', 'ada', 'bo', 'cy');
    const touches = () => ['cy', 'ada', 'bo'].map((name) => ({ name: 'touch', who: who(name) }));
    waits('cy', 'grab');
    expect(order(tick(room, store, touches()))).toEqual(['cy grab', 'ada touch', 'bo touch', 'cy touch']);
    expect(order(tick(room, store, touches()))).toEqual(['bo touch', 'cy touch', 'ada touch']);
    expect(order(tick(room, store, touches()))).toEqual(['cy touch', 'ada touch', 'bo touch']);
    const fourth = tick(room, store, touches());
    expect(order(fourth)).toEqual(['ada touch', 'bo touch', 'cy touch']);
    expect(said(fourth[0])).toEqual(['ada touches']);
  });
});

describe('a tick that runs away is undone whole', () => {
  /**
   * A Room of `duel` in which one follow-on is one too many, so that `call`, which raises `echo`, runs away; and a
   * tick of it that holds an entry among acts. What arrives while a unit runs waits, and then runs together as the
   * next unit: so `arriving` sends them as the tick's opening act, ada's `shoot`, ends. Gives how each of them ended.
   */
  function spun(...names: string[]) {
    const made = realm('duel', ...names);
    made.room.node.state.set('followOnBudget', 0);
    const holding = (arriving: () => void): Unit[] => {
      wait(made.room, { name: 'shoot', who: made.who('ada') }, arriving);
      return tick(made.room, made.store).slice(1);
    };
    return { ...made, holding };
  }

  it('one tick that holds an act, an entry and an act that runs away leaves the Room, the hub and the store as they were before it', () => {
    const { rooms, room, store, who, waits, shown, holding } = spun('ada', 'bo');
    const cy: Traveler = { name: 'cy' };
    rooms.arrive(cy);
    /** What the Room shows ada and the hub shows cy, where cy is, and everything the store keeps. */
    const held = () => ({ room: project(rooms.of(who('ada')), own(who('ada'))).view(), hub: project(rooms.of(cy), own(cy)).view(), where: rooms.of(cy).code, kept: store.keys('').map((key) => [key, store.get(key)]) });
    let before: ReturnType<typeof held> | undefined;
    const units = holding(() => {
      before = held();
      waits('ada', 'grab');
      rooms.enter(cy, room.code, 'play');
      waits('ada', 'call');
    });

    expect(order(units)).toEqual(['ada grab', 'cy enter', 'ada call']);
    expect(units.map((unit) => unit.refusal?.kind)).toEqual(['runaway', 'runaway', 'runaway']);
    expect(shown('ada').score).toBeUndefined();
    expect(rooms.of(cy)).not.toBe(room);
    expect(held()).toEqual(before);
  });

  it('who sat in the Room before, and whose coming back such a tick undoes, finds what the Room kept for them when they next come in', () => {
    const { rooms, room, store, who, waits, shown, holding } = spun('ada', 'bo', 'cy');
    waits('cy', 'grab');
    tick(room, store);
    expect(rooms.leave(who('cy'))).toBeUndefined();
    const units = holding(() => {
      rooms.enter(who('cy'), room.code, 'play');
      waits('ada', 'call');
    });

    expect(order(units)).toEqual(['cy enter', 'ada call']);
    expect(units.map((unit) => unit.refusal?.kind)).toEqual(['runaway', 'runaway']);
    expect(rooms.of(who('cy'))).not.toBe(room);
    expect(rooms.enter(who('cy'), room.code, 'play')).toBeUndefined();
    expect(shown('cy').score).toBe(1);
  });
});
