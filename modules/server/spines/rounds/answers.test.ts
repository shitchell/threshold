import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { travelerId } from '../../../shared/ids';
import { match } from '../../../shared/commands';
import { catalogue } from '../../boot';
import { manualClock } from '../../clock';
import { settings } from '../../config';
import type { Unit } from '../../dispatch';
import { defaults } from '../../loader';
import { node } from '../../node';
import { seeded } from '../../random';
import { Rooms } from '../../rooms';
import type { Traveler } from '../../sessions';
import memoryStore from '../../store/memory';
import { own, project } from '../../surfaces';
import type { Effect, Host } from '../index';

const served = await catalogue({ games: ['hub'], fixtures: [fileURLToPath(new URL('../../../../tests/fixtures/games/round-answers', import.meta.url))] }, defaults);

type Card = { id: string; name: string };

/**
 * A Realm that serves the hub and the fixture Game `round-answers`, with the dispatcher's own way in, on a clock the
 * test moves and dice of this seed. Ada, bo and cy play one Room, which has started: its `write` step runs. What a
 * test reads is what a surface is given — its view's blocks, its commands, its events — and a value of the Room; a
 * card is known by the id the view gives it, found by its wording. `wrap` gives the Game's spines as this Realm has them.
 */
function started(seed = 7, wrap: (host: Host) => Host = (host) => host) {
  const host = served.hosts.get('round-answers');
  if (host === undefined) throw new Error('round-answers did not load');
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  const clock = manualClock();
  const rooms = new Rooms(at, { ...served, hosts: new Map(served.hosts).set('round-answers', wrap(host)) }, seeded(seed), memoryStore(), clock);

  const enter = (name: string, code = 'round-answers'): Traveler => {
    const traveler = { name };
    rooms.arrive(traveler);
    expect(rooms.enter(traveler, code, 'play')).toBeUndefined();
    return traveler;
  };
  const act = (who: Traveler, name: string, more: { text?: string; target?: string } = {}): Unit => {
    const ended: Unit[] = [];
    rooms.act(who, { name, ...more }, (unit) => void ended.push(unit));
    expect(ended).toHaveLength(1);
    return ended[0] as Unit;
  };
  const ada = enter('ada');
  const room = rooms.of(ada);
  const [bo, cy] = [enter('bo', room.code), enter('cy', room.code)];
  expect(act(ada, 'start').accepted).toBe(true);
  const blocks = (who: Traveler) => project(room, own(who)).view().blocks as Record<string, unknown>[];
  const block = (who: Traveler, kind: string) => blocks(who).find((each) => each.kind === kind);
  const header = (who: Traveler) => block(who, 'round') as { round: number; step?: string };
  const cards = (who: Traveler) => (block(who, 'poll') as { cards: Card[] } | undefined)?.cards ?? [];
  const cardOf = (wording: string) => cards(cy).find((card) => card.name === wording)?.id ?? '';
  const offered = (who: Traveler) => rooms.commands(who).commands.find((command) => command.name === 'vote')?.slots[0]?.options?.map((option) => option.id);
  const told = (who: Traveler, unit: Unit) => project(room, own(who)).events(unit);
  const value = (name: string, metric: string) => room.things.get(travelerId(name))?.values[metric];
  return { rooms, room, clock, act, ada, bo, cy, blocks, block, header, cards, cardOf, offered, told, value };
}

/** The same Room once ada and bo have answered, cy has not, and the step's clock has run out: the vote on their answers runs. */
function voting() {
  const all = started();
  const { act, ada, bo, clock } = all;
  expect(act(ada, 'write', { text: 'apple' }).accepted).toBe(true);
  expect(act(bo, 'write', { text: 'pear' }).accepted).toBe(true);
  clock.advance(30_000);
  return all;
}

/** The Game's spines with one input more, `boost`: it raises an action about its sender, and what the spine does about it is the effect `weigh`, by 3. */
const boosting = (host: Host): Host => ({
  ...host,
  handle: (room, input) => (input.name === 'boost' ? [{ name: 'boost', who: input.who }] : host.handle(room, input)),
  own: (room, action) => (action.name === 'boost' && action.who !== undefined ? [{ effect: 'weigh', who: action.who.name, by: 3 } as Effect] : host.own(room, action)),
});

describe('a round with answers', () => {
  it('a step gives its own interpret to what runs while it does, and no other step does', () => {
    const { room, clock, act, ada, bo } = started();

    const during = room.spines.now(room, 'ada');
    act(ada, 'write', { text: 'apple' });
    act(bo, 'write', { text: 'pear' });
    clock.advance(30_000);
    const after = room.spines.now(room, 'ada');

    expect(during.step).toBe('write');
    expect(Object.keys(during.interpret ?? {})).toEqual(['vitality']);
    expect(after.step).toBe('vote');
    expect(after.interpret).toBeUndefined();
  });

  it('an answer is sealed once a step for its author, who alone is told it and shown it; the others are told and shown how many have answered', () => {
    const { act, ada, bo, blocks, block, told } = started();

    const first = act(ada, 'write', { text: 'apple' });
    const second = act(ada, 'write', { text: 'plum' });

    expect(told(ada, first)).toMatchObject([{ kind: 'answer', audience: 'you', data: { who: 'ada', text: 'apple' } }, { kind: 'answered', data: { answered: 1, of: 3 } }]);
    expect(told(bo, first)).toMatchObject([{ kind: 'answered', data: { answered: 1, of: 3 } }]);
    expect(told(bo, first)).toHaveLength(1);
    expect(second.accepted).toBe(false);
    expect(block(ada, 'ask')).toEqual({ kind: 'ask', question: 'Name a fruit.', answered: 1, of: 3, yours: 'apple' });
    expect(block(bo, 'ask')).toEqual({ kind: 'ask', question: 'Name a fruit.', answered: 1, of: 3 });
    expect(JSON.stringify(blocks(bo))).not.toContain('apple');
  });

  it('a poll over the answers lays out one card for each, unsigned; with notOwn nobody is offered their own, a pick of it is refused, and the step ends once everyone has picked who may', () => {
    const { act, ada, bo, cy, block, header, cards, cardOf, offered } = voting();

    expect(header(cy).step).toBe('vote');
    expect(cards(cy).map((card) => card.name).sort()).toEqual(['apple', 'pear']);
    expect(cards(cy).map((card) => Object.keys(card).sort())).toEqual([['id', 'name'], ['id', 'name']]);
    expect(offered(ada)).toEqual([cardOf('pear')]);
    expect(offered(bo)).toEqual([cardOf('apple')]);
    expect(offered(cy)).toEqual(cards(cy).map((card) => card.id));

    const mine = act(ada, 'vote', { target: cardOf('apple') });
    expect(mine.accepted).toBe(false);
    expect(block(ada, 'poll')).toMatchObject({ picked: [] });

    act(bo, 'vote', { target: cardOf('apple') });
    act(cy, 'vote', { target: cardOf('apple') });
    expect(header(cy).step).toBe('vote');
    act(ada, 'vote', { target: cardOf('pear') });
    expect(header(cy).step).toBe('reveal');
  });

  it('with notOwn the command of a poll knows the card of a traveler’s own answer and does not offer it: typed by its letter or in its own words it is refused as theirs, and is no pick of another answer that starts so', () => {
    const { rooms, clock, act, ada, bo, cy, cardOf } = started();
    act(ada, 'write', { text: 'no' });
    act(bo, 'write', { text: 'not again' });
    clock.advance(30_000);
    const commands = (who: Traveler) => rooms.commands(who).commands;
    const slot = (who: Traveler) => commands(who).find((command) => command.name === 'vote')?.slots[0];

    expect(slot(ada)).toMatchObject({ options: [{ id: cardOf('not again') }], own: [{ id: cardOf('no'), name: 'no' }] });
    expect(slot(bo)).toMatchObject({ options: [{ id: cardOf('no') }], own: [{ id: cardOf('not again'), name: 'not again' }] });
    expect(slot(cy)?.options).toHaveLength(2);
    expect(slot(cy)).not.toHaveProperty('own');

    for (const typed of ['no', 'NO', cardOf('no')]) expect(match(`vote ${typed}`, commands(ada))).toMatchObject({ refusal: { kind: 'own', option: { id: cardOf('no') } } });
    expect(match('vote not', commands(ada))).toEqual({ act: { name: 'vote', target: cardOf('not again') } });
    expect(match('vote no', commands(bo))).toEqual({ act: { name: 'vote', target: cardOf('no') } });
  });

  it('a poll lays the answers out in an order drawn for it, which is not the order they were sealed in; an ask that has everyone’s answer ends before its clock', () => {
    const orders = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const { act, ada, bo, cy, header, cards } = started(seed);
      act(ada, 'write', { text: 'apple' });
      act(bo, 'write', { text: 'pear' });
      expect(header(cy).step).toBe('write');
      act(cy, 'write', { text: 'plum' });
      expect(header(cy).step).toBe('vote');
      expect(cards(ada)).toEqual(cards(cy));
      return cards(cy).map((card) => card.name);
    });

    for (const order of orders) expect([...order].sort()).toEqual(['apple', 'pear', 'plum']);
    expect(new Set(orders.map((order) => order.join(' '))).size).toBeGreaterThan(1);
  });

  it('a reveal raises shown once for each answer — about its author, with the picks it got as the amount — one beat apart where the step has no clock of its own, and all as it begins where it has one', () => {
    const { clock, act, ada, bo, cy, block, header, cards, cardOf, value } = voting();
    const author: Record<string, string> = { apple: 'ada', pear: 'bo' };
    const [first, second] = cards(cy).map((card) => author[card.name]) as [string, string];
    act(bo, 'vote', { target: cardOf('apple') });
    act(cy, 'vote', { target: cardOf('apple') });
    act(ada, 'vote', { target: cardOf('pear') });
    const votes: Record<string, number> = { ada: 2, bo: 1 };
    const revealed = () => (block(cy, 'reveal') as { answers?: Record<string, unknown>[] } | undefined)?.answers;

    expect(header(cy).step).toBe('reveal');
    expect(value(first, 'score')).toBe(votes[first]);
    expect(value(second, 'score')).toBeUndefined();
    expect(revealed()).toMatchObject([{ who: first }]);
    expect(revealed()).toHaveLength(1);

    clock.advance(4_999);
    expect(value(second, 'score')).toBeUndefined();
    clock.advance(1);
    expect(value(second, 'score')).toBe(votes[second]);
    expect(revealed()).toMatchObject([{ who: first }, { who: second, text: second === 'ada' ? 'apple' : 'pear', picks: second === 'ada' ? ['bo', 'cy'] : ['ada'], weight: votes[second] }]);
    expect(header(cy).step).toBe('reveal');

    clock.advance(5_000);
    expect(header(cy).step).toBe('recap');
    expect([value('ada', 'bows'), value('bo', 'bows'), value('cy', 'bows')]).toEqual([1, 1, 0]);
    expect(revealed()).toHaveLength(2);

    clock.advance(3_999);
    expect(header(cy).round).toBe(1);
    clock.advance(1);
    expect(header(cy).round).toBe(2);
    expect(block(cy, 'ask')).toMatchObject({ answered: 0, of: 3 });
    expect([value('ada', 'score'), value('bo', 'score'), value('ada', 'bows'), value('bo', 'bows')]).toEqual([2, 1, 1, 1]);
  });

  it('weigh multiplies a pick of the running poll, once a poll, and its owner alone is told: the reveal gives the answer that many votes; with no poll running it does nothing', () => {
    const { clock, act, ada, bo, cy, block, cardOf, told, value } = started(7, boosting);

    const early = act(cy, 'boost');
    act(ada, 'write', { text: 'apple' });
    act(bo, 'write', { text: 'pear' });
    act(cy, 'write', { text: 'plum' });
    act(cy, 'vote', { target: cardOf('apple') });
    const once = act(cy, 'boost');
    const twice = act(cy, 'boost');
    act(bo, 'vote', { target: cardOf('apple') });
    act(ada, 'vote', { target: cardOf('pear') });
    clock.advance(10_000);

    expect(told(cy, early)).toMatchObject([{ kind: 'weigh', data: { outcome: 'not-applicable', reason: 'no-poll' } }]);
    expect(told(cy, once)).toMatchObject([{ kind: 'weigh', audience: 'you', data: { outcome: 'applied', by: 3 } }]);
    expect(told(bo, once)).toEqual([]);
    expect(told(cy, twice)).toMatchObject([{ kind: 'weigh', data: { outcome: 'not-applicable', reason: 'weighed-already' } }]);
    expect([value('ada', 'score'), value('bo', 'score'), value('cy', 'score')]).toEqual([4, 1, 0]);
    expect((block(bo, 'reveal') as { answers: Record<string, unknown>[] }).answers.find((answer) => answer.who === 'ada')).toMatchObject({ picks: ['cy', 'bo'], weight: 4 });
  });
});
