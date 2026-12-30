import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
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
import type { Effect } from '../index';
import type { Flow } from './flow';

const served = await catalogue({ games: ['hub'], fixtures: [fileURLToPath(new URL('../../../../tests/fixtures/games/round-answers', import.meta.url))] }, defaults);

/**
 * A Realm that serves the hub and the fixture Game `round-answers`, with the dispatcher's own way in, on a clock the
 * test moves. Its `ask` step takes no input yet: here `write` is one, which raises `answer` sealed, as the step will;
 * what `answer` does itself is the spine's own effect of that name. Ada, bo and cy play one Room, which has started.
 */
function started() {
  const host = served.hosts.get('round-answers');
  if (host === undefined) throw new Error('round-answers did not load');
  const asking: typeof host = {
    ...host,
    handle: (room, input) => (input.name === 'write' ? [{ name: 'answer', who: input.who, data: { text: input.text }, sealed: true }] : host.handle(room, input)),
    own: (room, action) => (action.name === 'answer' && action.who !== undefined ? [{ effect: 'answer', who: action.who.name, text: action.data?.text } as Effect] : host.own(room, action)),
  };
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  const clock = manualClock();
  const rooms = new Rooms(at, { ...served, hosts: new Map(served.hosts).set('round-answers', asking) }, seeded(7), memoryStore(), clock);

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
  const flow = () => room.flow.rounds as Flow;
  const card = (author: string) => flow().answers.find((answer) => answer.who === author)?.card ?? '';
  const value = (name: string, metric: string) => room.things.get(name)?.values[metric];
  return { rooms, room, clock, act, ada, bo, cy, flow, card, value };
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

  it('an answer is sealed once a round for its author, who alone is told it', () => {
    const { room, act, ada, bo, flow } = started();

    const first = act(ada, 'write', { text: 'apple' });
    const second = act(ada, 'write', { text: 'plum' });

    expect(project(room, own(ada)).events(first)).toMatchObject([{ kind: 'answer', audience: 'you', data: { who: 'ada', text: 'apple' } }]);
    expect(project(room, own(bo)).events(first)).toEqual([]);
    expect(second.accepted).toBe(false);
    expect(flow().answers).toEqual([{ who: 'ada', text: 'apple' }]);
  });

  it('a poll over the answers lays out one card for each, unsigned; with notOwn nobody is offered their own, a pick of it is refused, and the step ends once everyone has picked who may', () => {
    const { rooms, room, act, ada, bo, cy, flow, card } = voting();
    const offered = (who: Traveler) => rooms.commands(who).commands.find((command) => command.name === 'vote')?.slots[0]?.options?.map((option) => option.id);
    const poll = project(room, own(cy)).view().blocks.find((block) => block.kind === 'poll') as { cards: Record<string, unknown>[] } | undefined;

    expect(flow().at).toBe(1);
    expect([card('ada'), card('bo')].sort()).toEqual(['A', 'B']);
    expect(poll?.cards).toEqual([{ id: 'A', name: card('ada') === 'A' ? 'apple' : 'pear' }, { id: 'B', name: card('ada') === 'A' ? 'pear' : 'apple' }]);
    expect(offered(ada)).toEqual([card('bo')]);
    expect(offered(bo)).toEqual([card('ada')]);
    expect(offered(cy)).toEqual(['A', 'B']);

    const mine = act(ada, 'vote', { target: card('ada') });
    expect(mine.accepted).toBe(false);
    expect(flow().picks).toEqual({});

    act(bo, 'vote', { target: card('ada') });
    act(cy, 'vote', { target: card('ada') });
    expect(flow().at).toBe(1);
    act(ada, 'vote', { target: card('bo') });
    expect(flow().at).toBe(2);
  });

  it('a reveal raises shown once for each answer — about its author, with the picks it got as the amount — one beat apart where the step has no clock of its own, and all as it begins where it has one', () => {
    const { room, clock, act, ada, bo, cy, flow, card, value } = voting();
    act(bo, 'vote', { target: card('ada') });
    act(cy, 'vote', { target: card('ada') });
    act(ada, 'vote', { target: card('bo') });
    const votes: Record<string, number> = { ada: 2, bo: 1 };
    const [first, second] = flow().answers.map((answer) => answer.who) as [string, string];
    const revealed = () => (project(room, own(cy)).view().blocks.find((block) => block.kind === 'reveal') as { answers?: Record<string, unknown>[] } | undefined)?.answers;

    expect(flow().at).toBe(2);
    expect(value(first, 'score')).toBe(votes[first]);
    expect(value(second, 'score')).toBeUndefined();
    expect(revealed()).toMatchObject([{ who: first, card: 'A' }]);
    expect(revealed()).toHaveLength(1);

    clock.advance(4_999);
    expect(value(second, 'score')).toBeUndefined();
    clock.advance(1);
    expect(value(second, 'score')).toBe(votes[second]);
    expect(revealed()).toMatchObject([{ who: first }, { who: second, card: 'B', text: second === 'ada' ? 'apple' : 'pear', picks: second === 'ada' ? ['bo', 'cy'] : ['ada'] }]);
    expect(flow().at).toBe(2);

    clock.advance(5_000);
    expect(flow().at).toBe(3);
    expect([value('ada', 'bows'), value('bo', 'bows'), value('cy', 'bows')]).toEqual([1, 1, 0]);
    expect(revealed()).toHaveLength(2);

    clock.advance(3_999);
    expect(flow().round).toBe(0);
    clock.advance(1);
    expect(flow().round).toBe(1);
    expect(flow().answers).toEqual([]);
    expect([value('ada', 'score'), value('bo', 'score'), value('ada', 'bows'), value('bo', 'bows')]).toEqual([2, 1, 1, 1]);
  });
});
