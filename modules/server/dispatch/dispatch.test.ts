import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { travelerId } from '../../shared/ids';
import { loaded, world } from '../../../tests/support/in-process';
import { catalogue } from '../boot';
import { manualClock } from '../clock';
import { settings } from '../config';
import { defaults } from '../loader';
import { node } from '../node';
import { seeded } from '../random';
import { Rooms, type Room } from '../rooms';
import type { Traveler } from '../sessions';
import type { Store } from '../store';
import memoryStore from '../store/memory';
import { own, project } from '../surfaces';
import { intake, type Unit } from './index';

/** A Game with one action for each way an effect and a rule can end; each enter by its id opens a Room. */
const batch = fileURLToPath(new URL('../../../tests/fixtures/paths/batch', import.meta.url));
/** A Game whose state holds bytes. */
const bytes = fileURLToPath(new URL('../../../tests/fixtures/paths/bytes', import.meta.url));
const served = await catalogue({ games: ['hub'], fixtures: [batch, bytes] }, defaults);

/** A Realm that serves the hub and `batch`, with the dispatcher's own way in: an act, and the unit it ended as. */
function realm(set: Record<string, unknown> = {}) {
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  for (const [name, value] of Object.entries(set)) at.state.set(name, value);
  const kept = memoryStore();
  let transactions = 0;
  const store: Store = { ...kept, transaction: (unit) => ((transactions += 1), kept.transaction(unit)) };
  const rooms = new Rooms(at, served, seeded(7), store, manualClock());

  /** A traveler of this name, in a new Room of `batch`, or in the Room with this code. */
  const enter = (name: string, code = 'batch'): Traveler => {
    const traveler = { name };
    rooms.arrive(traveler);
    expect(rooms.enter(traveler, code, 'play')).toBeUndefined();
    return traveler;
  };
  const act = (who: Traveler, name: string): Unit => {
    const ended: Unit[] = [];
    rooms.act(who, { name }, (unit) => void ended.push(unit));
    expect(ended).toHaveLength(1);
    return ended[0] as Unit;
  };
  const listed = (who: Traveler) => rooms.commands(who).commands.map((command) => command.name);
  /** What the traveler of this name is told of a unit of the Room that opened last. */
  const events = (unit: Unit, name: string) => project(rooms.all().at(-1) as Room, own({ name })).events(unit);
  return { rooms, store, enter, act, listed, events, transactions: () => transactions };
}

/** What `count` says: the Room's state and who is here, as the next rule reads them. */
const said = (unit: Unit) => unit.records.map((record) => record.data.text).join(' ');

describe('each effect ends applied, not applicable or failed, and is recorded with its reason', () => {
  it('applied: the value moved, and the record says from what to what', () => {
    const { enter, act } = realm();
    const unit = act(enter('ada'), 'gain');
    expect(unit.accepted).toBe(true);
    expect(unit.records).toMatchObject([{ effect: 'add', outcome: 'applied', reason: 'written', data: { who: 'ada', metric: 'score', from: 0, to: 2 } }]);
  });

  it('not applicable: the target lacks what the effect acts on, nothing happens, and the batch carries on', () => {
    const { enter, act } = realm();
    const unit = act(enter('ada'), 'miss');
    expect(unit.accepted).toBe(true);
    expect(unit.records).toMatchObject([
      { effect: 'add', outcome: 'not-applicable', reason: 'no-such-thing' },
      { effect: 'say', outcome: 'applied', reason: 'said', data: { text: 'after the miss, ada' } },
    ]);
  });

  it('failed: a spend from an empty budget, and the unit is refused for it', () => {
    const { enter, act } = realm();
    const ada = enter('ada');
    expect(act(ada, 'spend').records).toMatchObject([{ effect: 'add', outcome: 'applied', data: { metric: 'coins', from: 1, to: 0 } }]);
    const unit = act(ada, 'spend');
    expect(unit.accepted).toBe(false);
    expect(unit.records).toMatchObject([{ effect: 'add', outcome: 'failed', reason: 'empty-budget' }]);
    expect(unit.refusal).toMatchObject({ kind: 'effect', effect: 'add', data: { outcome: 'failed', reason: 'empty-budget', metric: 'coins' } });
  });

  it('the Room keeps each unit in its log, the refused one too', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    act(ada, 'spend');
    act(ada, 'spend');
    expect(rooms.of(ada).log).toMatchObject([
      { who: 'ada', action: 'enter', accepted: true, rev: 2 },
      { who: 'ada', action: 'spend', accepted: true, rev: 3 },
      { who: 'ada', action: 'spend', accepted: false, rev: 3, records: [{ outcome: 'failed', reason: 'empty-budget' }] },
    ]);
  });

  it('an effect this server has no file for refuses the batch by its name, and nothing before it stays', () => {
    const { enter, act } = realm();
    const ada = enter('ada');
    const unit = act(ada, 'hurt');
    expect(unit.accepted).toBe(false);
    expect(unit.refusal).toEqual({ kind: 'effect-not-built', effect: 'levitate' });
    expect(act(ada, 'gain').records).toMatchObject([{ data: { from: 0, to: 2 } }]);

    const within = act(ada, 'maim');
    expect(within.accepted).toBe(false);
    expect(within.refusal).toEqual({ kind: 'effect-not-built', effect: 'levitate' });
    expect(act(ada, 'gain').records).toMatchObject([{ data: { from: 2, to: 4 } }]);
    expect(act(ada, 'greet').records).toMatchObject([{ effect: 'once' }, { effect: 'onceEach', group: [{ data: { metric: 'keys', from: 0, to: 1 } }] }]);
  });

  it('through the text client, inside an attempt too: refused by the name of the effect, exit code 1, and nothing of the batch stays', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(batch) });
    await threshold('do', '--as', 'ada', 'enter batch');
    const refused = await threshold('do', '--as', 'ada', 'maim');
    expect(refused.code).toBe(1);
    expect(refused.lines.join('\n')).toContain('the effect levitate');
    expect(refused.lines.at(-1)).toContain('commands:');
    const after = await threshold('do', '--as', 'ada', 'gain');
    expect(after.lines).toContain('score 0 → 2');
  });
});

describe('must', () => {
  it('turns not applicable into failed: the batch is undone, the effect before it included', () => {
    const { enter, act } = realm();
    const ada = enter('ada');
    const unit = act(ada, 'insist');
    expect(unit.accepted).toBe(false);
    expect(unit.records).toMatchObject([
      { effect: 'add', outcome: 'applied' },
      { effect: 'must', outcome: 'failed', reason: 'not-applicable', group: [{ effect: 'add', outcome: 'not-applicable', reason: 'no-such-thing' }] },
    ]);
    expect(unit.refusal).toMatchObject({ kind: 'effect', effect: 'add', data: { outcome: 'failed', reason: 'no-such-thing' } });
    expect(act(ada, 'gain').records).toMatchObject([{ data: { from: 0, to: 2 } }]);
  });
});

describe('once and onceEach', () => {
  it('once applies the first time in the Room, whoever it is about, and onceEach the first time for each traveler', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const bo = enter('bo', rooms.of(ada).code);

    expect(act(ada, 'greet').records).toMatchObject([
      { effect: 'once', outcome: 'applied', group: [{ effect: 'say', outcome: 'applied' }] },
      { effect: 'onceEach', outcome: 'applied', group: [{ effect: 'add', data: { who: 'ada', metric: 'keys', from: 0, to: 1 } }] },
    ]);
    expect(act(bo, 'greet').records).toMatchObject([
      { effect: 'once', outcome: 'not-applicable', reason: 'already-applied' },
      { effect: 'onceEach', outcome: 'applied', group: [{ effect: 'add', data: { who: 'bo', from: 0, to: 1 } }] },
    ]);
    const again = act(ada, 'greet');
    expect(again.accepted).toBe(true);
    expect(again.records).toMatchObject([
      { effect: 'once', outcome: 'not-applicable', reason: 'already-applied' },
      { effect: 'onceEach', outcome: 'not-applicable', reason: 'already-applied' },
    ]);
  });

  it('a once that holds an effect on whoever acted is one once, whoever acts: the second to come is not the first', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const bo = enter('bo', rooms.of(ada).code);

    expect(act(ada, 'claim').records).toMatchObject([{ effect: 'once', outcome: 'applied', group: [{ effect: 'add', data: { who: 'ada', from: 0, to: 1 } }, { effect: 'say', data: { text: 'ada is the first to claim' } }] }]);
    expect(act(bo, 'claim').records).toMatchObject([{ effect: 'once', outcome: 'not-applicable', reason: 'already-applied' }]);
  });

  it('a once behind a list that grows with the Room is the same once: it does not apply again when a second traveler has entered', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    expect(act(ada, 'rally').records).toMatchObject([{ effect: 'add' }, { effect: 'once', outcome: 'applied' }]);
    enter('bo', rooms.of(ada).code);
    expect(act(ada, 'rally').records).toMatchObject([{ effect: 'add' }, { effect: 'add' }, { effect: 'once', outcome: 'not-applicable', reason: 'already-applied' }]);
  });

  it('an onceEach for each traveler of the Room is the same for each of them, whoever acts: nobody is handed a second key', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const bo = enter('bo', rooms.of(ada).code);

    expect(act(ada, 'hand').records).toMatchObject([{ effect: 'onceEach', outcome: 'applied', group: [{ data: { who: 'ada', from: 0, to: 1 } }] }, { effect: 'onceEach', outcome: 'applied', group: [{ data: { who: 'bo', from: 0, to: 1 } }] }]);
    expect(act(bo, 'hand').records).toMatchObject([{ effect: 'onceEach', outcome: 'not-applicable', reason: 'already-applied' }, { effect: 'onceEach', outcome: 'not-applicable', reason: 'already-applied' }]);
  });

  it('once is per Room: another Room of the same Game applies it again', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const cy = enter('cy');
    expect(rooms.of(cy)).not.toBe(rooms.of(ada));
    act(ada, 'greet');
    expect(act(cy, 'greet').records).toMatchObject([{ effect: 'once', outcome: 'applied' }, { effect: 'onceEach', outcome: 'applied' }]);
  });
});

describe('patch, set and refuse', () => {
  it('a patch merges into the Room’s state by key, and the next rule reads what it left', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const bo = enter('bo', rooms.of(ada).code);
    expect(act(ada, 'note').records).toMatchObject([{ effect: 'patch', outcome: 'applied' }]);
    act(bo, 'note');
    expect(said(act(ada, 'count'))).toBe('pokes 2 · notes ada,bo · here ada,bo');
  });

  it('a patch with a value of another type than the declared state fails, naming the key and both types', () => {
    const { enter, act } = realm();
    const unit = act(enter('ada'), 'retitle');
    expect(unit.accepted).toBe(false);
    expect(unit.records).toMatchObject([{ effect: 'patch', outcome: 'failed', reason: 'wrong-type', data: { key: 'title', expected: 'string', got: 'number' } }]);
  });

  it('a patch that puts a set where the declared state keeps a plain object fails as a value of another type, and the state is as it was', () => {
    const { enter, act } = realm();
    const ada = enter('ada');
    const unit = act(ada, 'shelve');
    expect(unit.accepted).toBe(false);
    expect(unit.records).toMatchObject([{ effect: 'patch', outcome: 'failed', reason: 'wrong-type', data: { key: 'notes', expected: 'object', got: 'set' } }]);
    act(ada, 'note');
    expect(said(act(ada, 'count'))).toBe('pokes 1 · notes ada · here ada');
  });

  it('an action is listed and taken only while its `when` holds; sent anyway it is refused in the Game’s wording', () => {
    const { enter, act, listed } = realm();
    const ada = enter('ada');
    expect(listed(ada)).toContain('arm');
    expect(listed(ada)).not.toContain('fire');
    expect(act(ada, 'fire')).toMatchObject({ accepted: false, refusal: { kind: 'not-now', words: 'Arm first.' }, records: [] });

    expect(act(ada, 'arm').records).toMatchObject([{ effect: 'set', outcome: 'applied', data: { metric: 'ready', from: false, to: true } }]);
    expect(listed(ada)).toContain('fire');
    expect(act(ada, 'fire').records).toMatchObject([{ effect: 'add', data: { from: 0, to: 10 } }]);
  });

  it('refuse refuses the whole action in the Game’s words, and the effect before it is undone', () => {
    const { enter, act } = realm();
    const ada = enter('ada');
    const unit = act(ada, 'no');
    expect(unit).toMatchObject({ accepted: false, refusal: { kind: 'effect', effect: 'refuse', words: 'Not today.' } });
    expect(act(ada, 'gain').records).toMatchObject([{ data: { from: 0, to: 2 } }]);
  });

  it('an act that is no action of the Game, and an act of a watcher, are refused as no command', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const bo = { name: 'bo' };
    rooms.arrive(bo);
    rooms.enter(bo, rooms.of(ada).code, 'watch');
    expect(act(ada, 'constructor')).toMatchObject({ accepted: false, refusal: { kind: 'no-such-command' } });
    expect(act(bo, 'gain')).toMatchObject({ accepted: false, refusal: { kind: 'no-such-command' } });
  });
});

describe('a rule that throws', () => {
  it('refuses its own batch with what it threw, and the Room goes on answering', () => {
    const { enter, act } = realm();
    const ada = enter('ada');
    const unit = act(ada, 'boom');
    expect(unit).toMatchObject({ accepted: false, refusal: { kind: 'rule-broke', action: 'boom', message: 'the rule broke' }, records: [] });
    expect(act(ada, 'gain').accepted).toBe(true);
  });

  it('a rule that writes to its context throws, for the context is frozen: the state is as it was', () => {
    const { enter, act } = realm();
    const ada = enter('ada');
    expect(act(ada, 'scribble')).toMatchObject({ accepted: false, refusal: { kind: 'rule-broke', action: 'scribble' } });
    expect(said(act(ada, 'count'))).toBe('pokes 0 · notes  · here ada');
  });

  it('a rule that writes into bytes of its context writes into a copy of its own: the bytes of the Room are as they were', () => {
    const { enter, act } = realm();
    const ada = enter('ada', 'bytes');
    expect(said(act(ada, 'smudge'))).toBe('smudged to 9');
    expect(said(act(ada, 'read'))).toBe('cell 0');
  });

  it('a rule that answers with a promise has given no list of effects: its batch is refused, and what the promise comes to ends nothing', async () => {
    const { enter, act } = realm();
    const ada = enter('ada');
    const rejected: unknown[] = [];
    const note = (reason: unknown) => void rejected.push(reason);
    process.on('unhandledRejection', note);
    expect(act(ada, 'later')).toMatchObject({ accepted: false, refusal: { kind: 'rule-broke', action: 'later' }, records: [{ outcome: 'failed', reason: 'not-a-list' }] });
    await new Promise((resolve) => setTimeout(resolve, 5));
    process.off('unhandledRejection', note);
    expect(rejected).toEqual([]);
  });

  it('through the text client: the one who sent it is told, exit code 1, and the server still answers', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: await loaded(batch) });
    await threshold('do', '--as', 'ada', 'enter batch');
    const broke = await threshold('do', '--as', 'ada', 'boom');
    expect(broke.code).toBe(1);
    expect(broke.lines.join('\n')).toContain('the rule broke');
    const after = await threshold('do', '--as', 'ada', 'gain');
    expect(after.code).toBe(0);
    expect(after.lines).toContain('score 0 → 2');
  });
});

describe('what each traveler is told of a unit', () => {
  it('one event for each effect of a committed batch, for the whole Room, with how it ended', () => {
    const { enter, act, events } = realm();
    const unit = act(enter('ada'), 'gain');
    expect(events(unit, 'ada')).toEqual([{ type: 'event', rev: unit.rev, time: 0, kind: 'add', audience: 'room', data: { who: 'ada', metric: 'score', by: 2, from: 0, to: 2, outcome: 'applied', reason: 'written' } }]);
    expect(events(unit, 'bo')).toEqual(events(unit, 'ada'));
  });

  it('a line said to one traveler is an event for that traveler alone', () => {
    const { rooms, enter, act, events } = realm();
    const ada = enter('ada');
    enter('bo', rooms.of(ada).code);
    const unit = act(ada, 'whisper');
    expect(events(unit, 'ada')).toMatchObject([{ kind: 'say', audience: 'you', data: { text: 'only for you' } }]);
    expect(events(unit, 'bo')).toMatchObject([{ kind: 'say', audience: 'you', data: { text: 'for the one beside you' } }]);
  });

  it('an effect made by hand, with a thing where an id belongs, is not applicable, and what is told of it is plain data', () => {
    const { enter, act, events } = realm();
    const unit = act(enter('ada'), 'raw');
    expect(unit.accepted).toBe(true);
    expect(unit.records).toMatchObject([{ effect: 'say', outcome: 'not-applicable', reason: 'no-such-thing' }]);
    expect(() => JSON.stringify(events(unit, 'ada'))).not.toThrow();
  });

  it('a refused unit is no event: nothing applied', () => {
    const { enter, act, events } = realm();
    const unit = act(enter('ada'), 'no');
    expect(events(unit, 'ada')).toEqual([]);
  });
});

describe('intake and the unit', () => {
  it('an input that arrives while a unit runs waits until that unit has ended', () => {
    const { rooms, store, enter } = realm();
    const ada = enter('ada');
    const room = rooms.of(ada);
    const order: string[] = [];
    intake(room, { name: 'gain', who: ada }, store, (first) => {
      intake(room, { name: 'gain', who: ada }, store, (second) => order.push(`second from ${second.records[0]?.data.from}`));
      order.push(`first from ${first.records[0]?.data.from}`);
    });
    expect(order).toEqual(['first from 0', 'second from 2']);
    expect(room.queue).toEqual([]);
  });

  it('a unit is one store transaction, which keeps the Room’s state and each thing’s values; a refused unit keeps nothing', () => {
    const { rooms, store, enter, act, transactions } = realm();
    const ada = enter('ada');
    const { code } = rooms.of(ada);
    const before = transactions();
    act(ada, 'note');
    act(ada, 'gain');
    expect(transactions() - before).toBe(2);
    expect(store.get(`room/${code}/state`)).toEqual({ pokes: 1, title: 'batch', notes: { ada: 'was here' } });
    expect(store.get(`room/${code}/thing/${travelerId('ada')}`)).toMatchObject({ score: 2, coins: 1 });

    act(ada, 'no');
    expect(transactions() - before).toBe(3);
    expect(store.get(`room/${code}/thing/${travelerId('ada')}`)).toMatchObject({ score: 2 });
  });

  it('a committed unit moves the Room’s rev by one, and a refused unit does not move it', () => {
    const { rooms, enter, act, events } = realm();
    const ada = enter('ada');
    const { rev } = rooms.of(ada);
    expect(act(ada, 'gain').rev).toBe(rev + 1);
    expect(act(ada, 'no').rev).toBe(rev + 1);
    expect(rooms.of(ada).rev).toBe(rev + 1);
  });

  it('the log keeps the last units, as many as the setting effectLogUnits says', () => {
    const { rooms, enter, act } = realm({ effectLogUnits: 2 });
    const ada = enter('ada');
    for (const name of ['gain', 'arm', 'note']) act(ada, name);
    expect(rooms.of(ada).log.map((unit) => unit.action)).toEqual(['arm', 'note']);
    expect(settings.effectLogUnits.default).toBe(500);
  });
});

describe('through the text client, in the Game poke', () => {
  const entered = async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['poke'] });
    await threshold('do', '--as', 'ada', 'enter poke');
    return threshold;
  };

  it('poke: a line score 0 → 1, exit code 0, and then the view and the commands', async () => {
    const threshold = await entered();
    const reply = await threshold('do', '--as', 'ada', 'poke');
    expect(reply.code).toBe(0);
    expect(reply.lines[0]).toBe('score 0 → 1');
    expect(reply.lines.at(-1)).toMatch(/^commands: .*poke · try · inventory · mailbox · leave$/);
  });

  it('overspend: refused with its reason, exit code 1, and look still shows score 1', async () => {
    const threshold = await entered();
    await threshold('do', '--as', 'ada', 'poke');
    const reply = await threshold('do', '--as', 'ada', 'overspend');
    expect(reply.code).toBe(1);
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toMatch(/^No coins left\. · commands: /);
    const look = await threshold('look', '--as', 'ada');
    expect(look.lines.join('\n')).toMatch(/\bscore 1\b/);
    expect(look.lines.join('\n')).toMatch(/\bcoins 1\b/);
  });

  it('try: the outer effect applied and the attempt’s group did not, one line each, exit code 0', async () => {
    const threshold = await entered();
    const reply = await threshold('do', '--as', 'ada', 'try');
    expect(reply.code).toBe(0);
    expect(reply.lines.slice(0, 2)).toEqual(['score 0 → 1', 'No coins left.']);
    expect(reply.lines.join('\n')).toMatch(/\bcoins 1\b/);
  });

  it('typo: refused, naming the key the state does not declare, exit code 1', async () => {
    const threshold = await entered();
    const reply = await threshold('do', '--as', 'ada', 'typo');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toContain('"pokse"');
  });

  it('a value is each traveler’s own: bo, in the same Room, still has score 0 after ada pokes', async () => {
    const threshold = await entered();
    await threshold('do', '--as', 'bo', 'enter poke');
    await threshold('do', '--as', 'ada', 'poke');
    const reply = await threshold('do', '--as', 'bo', 'poke');
    expect(reply.lines).toContain('score 0 → 1');
  });

  it('the hub, whose Game declares no metric and writes none, shows no values', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['poke'] });
    const reply = await threshold('look', '--as', 'ada');
    expect(reply.code).toBe(0);
    expect(reply.lines.join('\n')).not.toMatch(/score|coins/);
  });
});
