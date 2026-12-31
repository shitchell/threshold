import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { travelerId } from '../../shared/ids';
import { world } from '../../../tests/support/in-process';
import { connect } from '../../shared/client';
import type { ServerMessage } from '../../shared/wire';
import { readProfile } from '../../text/files';
import { catalogue } from '../boot';
import { manualClock } from '../clock';
import { settings } from '../config';
import type { Unit } from '../dispatch';
import { players } from '../dispatch/table';
import { defaults } from '../loader';
import { node } from '../node';
import { seeded } from '../random';
import { Rooms, type Room } from '../rooms';
import { Sessions, type Traveler } from '../sessions';
import type { Effect } from '../spines';
import memoryStore from '../store/memory';
import { attach, controls, detach, own, place, project, roleOf, takeover, type Connection, type Surface } from './index';

const fixture = (name: string) => fileURLToPath(new URL(`../../../tests/fixtures/games/${name}`, import.meta.url));
const served = await catalogue({ games: ['hub'], fixtures: [fixture('surfaces'), fixture('vault')] }, defaults);

/** What `gift` moves, of bo's, where a test says nothing else: a point. */
const POINT: Effect[] = [{ effect: 'add', to: travelerId('bo'), metric: 'score', by: 5 } as Effect];

/**
 * A Realm that serves the hub and two fixture Games, `surfaces` and `vault`, with the dispatcher's own way in. Over the
 * spines of the one a test plays stands a step as `rounds` has one: `pick` is an action its spine marks sealed, which
 * moves its actor's score; `gift` another, which moves what the test says of bo's, whoever acts; `reveal` one that
 * releases. Its view holds a block of every thing's values, as a scoreboard does: what the Room keeps for each under
 * its name, and each traveler as a Game reads them — with what they carry — under `<name>, read`.
 */
function realm(set: Record<string, unknown> = {}, game = 'surfaces', gift = POINT) {
  const host = served.hosts.get(game);
  if (host === undefined) throw new Error(`${game} did not load`);
  const sealed = ['pick', 'gift'];
  const stepped: typeof host = {
    ...host,
    handle: (room, input) =>
      sealed.includes(input.name) ? [{ name: input.name, who: input.who, sealed: true }] : input.name === 'reveal' ? [{ name: 'reveal', releases: true }] : host.handle(room, input),
    own: (room, action) =>
      action.name === 'gift' ? gift : action.name === 'pick' && action.who !== undefined ? [{ effect: 'add', to: travelerId(action.who.name), metric: 'score', by: 20 } as Effect] : host.own(room, action),
    view: (room, traveler) => [
      ...host.view(room, traveler),
      { kind: 'scores', rows: [...[...room.things.values()].map(({ name, values }) => ({ id: name, ...values })), ...players(room).map(({ name, values }) => ({ id: `${name}, read`, ...values }))] },
    ],
  };
  const at = node({ id: 'lan', type: 'realm' });
  for (const [name, { default: value }] of Object.entries(settings)) at.state.set(name, value);
  for (const [name, value] of Object.entries(set)) at.state.set(name, value);
  const rooms = new Rooms(at, { ...served, hosts: new Map(served.hosts).set(game, stepped) }, seeded(7), memoryStore(), manualClock());

  const enter = (name: string, code = game): Traveler => {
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
  return { rooms, enter, act };
}

const stage: Surface = { kind: 'stage' };

/** What a surface's view holds of one thing, in the block that shows every thing's values. */
function row(room: Room, surface: Surface, id: string): Record<string, unknown> {
  const scores = project(room, surface).view().blocks.find((block) => block.kind === 'scores') as { rows: Record<string, unknown>[] } | undefined;
  return scores?.rows.find((each) => each.id === id) ?? {};
}

const kinds = (room: Room, surface: Surface) => project(room, surface).view().blocks.map((block) => block.kind);

describe('project: one function decides what each surface is told', () => {
  it('a line said to one traveler reaches the surfaces of that traveler and nobody else', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const room = rooms.of(ada);
    const bo = enter('bo', room.code);
    const unit = act(ada, 'shout');
    expect(project(room, own(ada)).events(unit)).toMatchObject([
      { type: 'event', rev: unit.rev, kind: 'say', audience: 'room', data: { text: 'ada shouts.' } },
      { kind: 'say', audience: 'you', data: { text: 'for your ears only' } },
    ]);
    expect(project(room, { ...own(ada), role: 'companion' }).events(unit)).toEqual(project(room, own(ada)).events(unit));
    expect(project(room, own(bo)).events(unit).map((event) => event.data.text)).toEqual(['ada shouts.']);
    expect(project(room, stage).events(unit).map((event) => event.data.text)).toEqual(['ada shouts.']);
  });

  it("a change to a metric marked visible: 'owner' reaches its owner's surface alone, as an event and in the view", () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const room = rooms.of(ada);
    const bo = enter('bo', room.code);
    const unit = act(ada, 'hoard');
    expect(project(room, own(ada)).events(unit)).toMatchObject([
      { kind: 'add', audience: 'you', data: { who: 'ada', metric: 'stash', from: 0, to: 1 } },
      { kind: 'say', audience: 'room' },
    ]);
    expect(project(room, own(bo)).events(unit).map((event) => event.kind)).toEqual(['say']);
    expect(project(room, stage).events(unit).map((event) => event.kind)).toEqual(['say']);
    expect(row(room, own(ada), 'ada')).toMatchObject({ stash: 1 });
    expect(row(room, own(bo), 'ada')).toEqual({ id: 'ada' });
    expect(row(room, own(bo), 'bo')).toMatchObject({ stash: 0 });
    expect(row(room, stage, 'ada')).toEqual({ id: 'ada' });
  });

  it('a change a spine marks sealed reaches at once the surfaces of the traveler whose value it moved, and every other surface — its actor\'s too — only on release; the stored value is already changed', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const room = rooms.of(ada);
    const bo = enter('bo', room.code);
    act(bo, 'poke');
    const gift = act(ada, 'gift');
    expect(project(room, own(bo)).events(gift)).toMatchObject([{ kind: 'add', audience: 'you', data: { who: 'bo', metric: 'score', from: 1, to: 6 } }]);
    expect(project(room, own(ada)).events(gift)).toEqual([]);
    expect(project(room, stage).events(gift)).toEqual([]);
    expect(room.things.get(travelerId('bo'))?.values.score).toBe(6);
    expect(row(room, own(bo), 'bo').score).toBe(6);
    expect(row(room, own(ada), 'bo').score).toBe(1);
    expect(row(room, stage, 'bo').score).toBe(1);

    const open = act(ada, 'poke');
    expect(project(room, own(bo)).events(open).map((event) => event.data.who)).toEqual(['ada']);
    expect(row(room, own(ada), 'bo').score).toBe(1);

    const reveal = act(bo, 'reveal');
    const released = [{ rev: reveal.rev, kind: 'add', audience: 'room', data: { who: 'bo', metric: 'score', from: 1, to: 6 } }];
    expect(project(room, own(ada)).events(reveal)).toMatchObject(released);
    expect(project(room, own(ada)).events(reveal)).toHaveLength(1);
    expect(project(room, stage).events(reveal)).toMatchObject(released);
    expect(project(room, own(bo)).events(reveal)).toEqual([]);
    expect(row(room, own(ada), 'bo').score).toBe(6);
    expect(row(room, stage, 'bo').score).toBe(6);
    expect(project(room, own(ada)).events(act(bo, 'reveal'))).toEqual([]);
  });

  it('under sealedToldTo: actor, a change a spine marks sealed reaches its actor\'s surface at once and every other surface only on release — also the surface of the traveler whose value it moved', () => {
    const { rooms, enter, act } = realm({ sealedToldTo: 'actor' });
    const ada = enter('ada');
    const room = rooms.of(ada);
    const bo = enter('bo', room.code);
    act(ada, 'poke');
    const pick = act(ada, 'pick');
    expect(project(room, own(ada)).events(pick)).toMatchObject([{ kind: 'add', audience: 'you', data: { who: 'ada', metric: 'score', from: 1, to: 21 } }]);
    expect(project(room, own(bo)).events(pick)).toEqual([]);
    expect(project(room, stage).events(pick)).toEqual([]);
    expect(room.things.get(travelerId('ada'))?.values.score).toBe(21);
    expect(row(room, own(ada), 'ada').score).toBe(21);
    expect(row(room, own(bo), 'ada').score).toBe(1);
    expect(row(room, stage, 'ada').score).toBe(1);

    const open = act(bo, 'poke');
    expect(project(room, own(ada)).events(open).map((event) => event.data.who)).toEqual(['bo']);
    expect(row(room, own(bo), 'ada').score).toBe(1);

    const gift = act(ada, 'gift');
    expect(project(room, own(ada)).events(gift)).toMatchObject([{ kind: 'add', audience: 'you', data: { who: 'bo', metric: 'score', from: 1, to: 6 } }]);
    expect(project(room, own(bo)).events(gift)).toEqual([]);
    expect(row(room, own(ada), 'bo').score).toBe(6);
    expect(row(room, own(bo), 'bo').score).toBe(1);

    const reveal = act(bo, 'reveal');
    const released = [
      { rev: reveal.rev, kind: 'add', audience: 'room', data: { who: 'ada', metric: 'score', from: 1, to: 21 } },
      { rev: reveal.rev, kind: 'add', audience: 'room', data: { who: 'bo', metric: 'score', from: 1, to: 6 } },
    ];
    expect(project(room, own(bo)).events(reveal)).toMatchObject(released);
    expect(project(room, own(bo)).events(reveal)).toHaveLength(2);
    expect(project(room, stage).events(reveal)).toMatchObject(released);
    expect(project(room, own(ada)).events(reveal)).toEqual([]);
    expect(row(room, own(bo), 'ada').score).toBe(21);
    expect(row(room, own(bo), 'bo').score).toBe(6);
    expect(row(room, stage, 'ada').score).toBe(21);
    expect(project(room, own(bo)).events(act(bo, 'reveal'))).toEqual([]);
  });

  it.each(['owner', 'actor'])('a sealed change that moved no traveler\'s value — a line said to the Room — reaches its actor\'s surface at once and every other surface on release, under sealedToldTo: %s too', (sealedToldTo) => {
    const { rooms, enter, act } = realm({ sealedToldTo }, 'surfaces', [{ effect: 'say', text: 'psst' } as Effect]);
    const ada = enter('ada');
    const room = rooms.of(ada);
    const bo = enter('bo', room.code);
    const gift = act(ada, 'gift');
    expect(project(room, own(ada)).events(gift)).toMatchObject([{ kind: 'say', audience: 'you', data: { text: 'psst' } }]);
    expect(project(room, own(bo)).events(gift)).toEqual([]);
    expect(project(room, stage).events(gift)).toEqual([]);

    const reveal = act(bo, 'reveal');
    expect(project(room, own(bo)).events(reveal)).toMatchObject([{ kind: 'say', audience: 'room', data: { text: 'psst' } }]);
    expect(project(room, stage).events(reveal)).toHaveLength(1);
    expect(project(room, own(ada)).events(reveal)).toEqual([]);
  });

  it('an open change to a value a seal still hides is held with the seal: whoever the seal hides nothing from is told it at once, every other surface on release, after the sealed change, and no view or event tells the hidden value before', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const room = rooms.of(ada);
    const bo = enter('bo', room.code);
    act(ada, 'poke');
    act(ada, 'pick');
    const open = act(ada, 'poke');
    expect(project(room, own(ada)).events(open)).toMatchObject([{ kind: 'add', audience: 'you', data: { who: 'ada', metric: 'score', from: 21, to: 22 } }]);
    expect(project(room, own(bo)).events(open)).toEqual([]);
    expect(project(room, stage).events(open)).toEqual([]);
    expect(row(room, own(ada), 'ada').score).toBe(22);
    expect(row(room, own(bo), 'ada').score).toBe(1);
    expect(row(room, stage, 'ada').score).toBe(1);

    const other = act(bo, 'poke');
    expect(project(room, own(ada)).events(other)).toMatchObject([{ audience: 'room', data: { who: 'bo', from: 0, to: 1 } }]);

    const reveal = act(bo, 'reveal');
    const released = [
      { rev: reveal.rev, kind: 'add', audience: 'room', data: { who: 'ada', metric: 'score', from: 1, to: 21 } },
      { rev: reveal.rev, kind: 'add', audience: 'room', data: { who: 'ada', metric: 'score', from: 21, to: 22 } },
    ];
    expect(project(room, own(bo)).events(reveal)).toMatchObject(released);
    expect(project(room, own(bo)).events(reveal)).toHaveLength(2);
    expect(project(room, stage).events(reveal)).toMatchObject(released);
    expect(project(room, own(ada)).events(reveal)).toEqual([]);
    expect(row(room, own(bo), 'ada').score).toBe(22);
    expect(row(room, stage, 'ada').score).toBe(22);
  });

  it('under openChangeUnderSeal: releases, an open change to a value a seal still hides releases the seal of that value and of no other: every surface is told the sealed change and then the open one, and reads the value as it is', () => {
    const { rooms, enter, act } = realm({ openChangeUnderSeal: 'releases' });
    const ada = enter('ada');
    const room = rooms.of(ada);
    const bo = enter('bo', room.code);
    act(ada, 'poke');
    act(bo, 'poke');
    act(ada, 'pick');
    act(bo, 'pick');
    const open = act(ada, 'poke');
    const both = [
      { rev: open.rev, kind: 'add', audience: 'room', data: { who: 'ada', metric: 'score', from: 1, to: 21 } },
      { rev: open.rev, kind: 'add', audience: 'room', data: { who: 'ada', metric: 'score', from: 21, to: 22 } },
    ];
    expect(project(room, own(bo)).events(open)).toMatchObject(both);
    expect(project(room, own(bo)).events(open)).toHaveLength(2);
    expect(project(room, stage).events(open)).toMatchObject(both);
    expect(project(room, own(ada)).events(open)).toMatchObject([{ audience: 'room', data: { who: 'ada', from: 21, to: 22 } }]);
    expect(project(room, own(ada)).events(open)).toHaveLength(1);
    expect(row(room, own(bo), 'ada').score).toBe(22);
    expect(row(room, stage, 'ada').score).toBe(22);
    expect(row(room, own(ada), 'bo').score).toBe(1);
    expect(row(room, stage, 'bo').score).toBe(1);

    const reveal = act(bo, 'reveal');
    expect(project(room, own(ada)).events(reveal)).toMatchObject([{ audience: 'room', data: { who: 'bo', from: 1, to: 21 } }]);
    expect(project(room, own(ada)).events(reveal)).toHaveLength(1);
    expect(project(room, own(bo)).events(reveal)).toEqual([]);
    expect(row(room, own(ada), 'bo').score).toBe(21);
  });

  it.each([
    { sealedToldTo: 'owner', told: 'bo', kept: 'ada' },
    { sealedToldTo: 'actor', told: 'ada', kept: 'bo' },
  ])('a sealed change to a value a traveler carries is told as one to a value the Room keeps, side by side: under sealedToldTo: $sealedToldTo both reach $told at once and $kept on release, in the events, in what a Game reads of them and in their own status block', ({ sealedToldTo, told, kept }) => {
    const moves = ['tally', 'gold'].map((metric) => ({ effect: 'add', to: travelerId('bo'), metric, by: 1 }) as Effect);
    const { rooms, enter, act } = realm({ sealedToldTo }, 'vault', [...moves, { effect: 'add', to: travelerId('bo'), metric: 'health', by: -1 } as Effect]);
    const ada = enter('ada');
    const room = rooms.of(ada);
    const bo = enter('bo', room.code);
    const surfaces = { ada: own(ada), bo: own(bo) };
    const [first, last] = [surfaces[told as 'ada' | 'bo'], surfaces[kept as 'ada' | 'bo']];
    const read = (surface: Surface) => {
      const { tally, gold, health } = row(room, surface, 'bo, read');
      return { tally, gold, health };
    };
    const shown = () => {
      const block = project(room, own(bo)).view().blocks.find((each) => each.kind === 'status') as { lines: { name: string; value: unknown }[] } | undefined;
      return Object.fromEntries((block?.lines ?? []).filter(({ name }) => ['tally', 'gold', 'health'].includes(name)).map(({ name, value }) => [name, value]));
    };
    const [before, after] = [{ tally: 0, gold: 0, health: 3 }, { tally: 1, gold: 1, health: expect.closeTo(2, 6) as unknown }];
    expect(read(first)).toEqual(before);

    const gift = act(ada, 'gift');
    const moved = [
      { kind: 'add', data: { who: 'bo', metric: 'tally', from: 0, to: 1 } },
      { kind: 'add', data: { who: 'bo', metric: 'gold', from: 0, to: 1 } },
      { kind: 'add', data: { who: 'bo', metric: 'health', from: 3, to: expect.closeTo(2, 6) as unknown } },
    ];
    expect(project(room, first).events(gift)).toMatchObject(moved);
    expect(project(room, last).events(gift)).toEqual([]);
    expect(project(room, stage).events(gift)).toEqual([]);
    expect(room.carried.get('bo')).toMatchObject({ 'vault:gold': 1 });
    expect(read(first)).toEqual(after);
    expect(read(last)).toEqual(before);
    expect(read(stage)).toEqual(before);
    expect(shown()).toEqual(told === 'bo' ? after : before);

    const reveal = act(ada, 'reveal');
    expect(project(room, last).events(reveal)).toMatchObject(moved);
    expect(project(room, stage).events(reveal)).toMatchObject(moved);
    expect(project(room, first).events(reveal)).toEqual([]);
    expect(read(last)).toEqual(after);
    expect(read(stage)).toEqual(after);
    expect(shown()).toEqual(after);
  });

  it('a surface shows the public view where its setting says so: text always, a stage nothing else, a browser by its own word or else by the setting publicView', () => {
    const { rooms, enter, act } = realm();
    const ada = enter('ada');
    const room = rooms.of(ada);
    act(ada, 'poke');
    const browser: Surface = { kind: 'browser', traveler: ada, role: 'primary' };
    expect(kinds(room, own(ada))).toEqual(['hall', 'scores', 'status', 'inventory']);
    expect(kinds(room, stage)).toEqual(['hall', 'scores']);
    expect(kinds(room, { ...browser, publicView: true })).toEqual(['hall', 'scores', 'status', 'inventory']);
    // What the public view does not hold: her own values, and the scores as only she may read them.
    expect(kinds(room, { ...browser, publicView: false })).toEqual(['scores', 'status', 'inventory']);
    expect(kinds(room, browser)).toEqual(['hall', 'scores', 'status', 'inventory']);
    place({ kind: 'stage', send: () => {} }, room);
    expect(kinds(room, browser)).toEqual(['scores', 'status', 'inventory']);
    expect(kinds(room, own(ada))).toEqual(['hall', 'scores', 'status', 'inventory']);

    const always = realm({ publicView: 'on' });
    const cy = always.enter('cy');
    place({ kind: 'stage', send: () => {} }, always.rooms.of(cy));
    expect(kinds(always.rooms.of(cy), { kind: 'browser', traveler: cy, role: 'primary' })).toContain('hall');
    const never = realm({ publicView: 'off' });
    const di = never.enter('di');
    expect(kinds(never.rooms.of(di), { kind: 'browser', traveler: di, role: 'primary' })).not.toContain('hall');
  });

  it('a companion is offered takeover and nothing else, every command of its session hidden behind why; a stage is offered nothing', () => {
    const { rooms, enter } = realm();
    const ada = enter('ada');
    const room = rooms.of(ada);
    const possible = () => rooms.commands(ada);
    expect(project(room, own(ada)).commands(possible)).toEqual(possible());
    const offered = project(room, { ...own(ada), role: 'companion' }).commands(possible);
    expect(offered.commands.map((command) => command.name)).toEqual(['takeover']);
    expect(offered.hidden?.map((command) => [command.name, command.reason.kind])).toEqual(possible().commands.map((command) => [command.name, 'not-primary']));
    expect(project(room, stage).commands(possible)).toEqual({ type: 'commands', rev: room.rev, wordNamingBoth: 'refused', commands: [] });
  });
});

describe('the set of primaries', () => {
  const session = () => {
    const made = new Sessions().attach({ name: 'ada' });
    if ('refused' in made) throw new Error(made.refused);
    return made.session;
  };

  it('a surface that asks for primary gets it only while its session has none connected, and one that asks for companion is never primary by arriving', () => {
    const ada = session();
    const [first, second, third]: Connection[] = [0, 1, 2].map(() => ({ kind: 'text', session: ada, send: () => {} }));
    if (first === undefined || second === undefined || third === undefined) throw new Error('three surfaces');
    expect(attach(third, 'companion')).toBe('companion');
    expect(attach(first, 'primary')).toBe('primary');
    expect(attach(second, 'primary')).toBe('companion');
    detach(first);
    expect([roleOf(second), roleOf(third)]).toEqual(['companion', 'companion']);
    expect([second, third].filter(controls)).toEqual([]);
  });

  it('takeover demotes the old primary in the same step, and says who it was; a stage has no role and takes none', () => {
    const ada = session();
    const [first, second]: Connection[] = [0, 1].map(() => ({ kind: 'text', session: ada, send: () => {} }));
    if (first === undefined || second === undefined) throw new Error('two surfaces');
    attach(first, 'primary');
    attach(second, 'companion');
    expect(takeover(second)).toEqual([first]);
    expect([roleOf(first), roleOf(second)]).toEqual(['companion', 'primary']);
    expect([controls(first), controls(second)]).toEqual([false, true]);
    expect(takeover(second)).toEqual([]);
    const screen: Connection = { kind: 'stage', send: () => {} };
    expect(takeover(screen)).toEqual([]);
    expect([roleOf(screen), controls(screen)]).toEqual([undefined, false]);
  });

  it('no session ever holds two primaries, whatever the order of takeover and disconnect', () => {
    const steps = [0, 1, 2].flatMap((who) => (['primary', 'companion', 'takeover', 'detach'] as const).map((does) => ({ who, does })));
    let walked = 0;
    const broken: string[] = [];
    const walk = (done: typeof steps, further: number) => {
      const ada = session();
      const surfaces: Connection[] = [0, 1, 2].map(() => ({ kind: 'text', session: ada, send: () => {} }));
      const path = () => done.map(({ who, does }) => `${who} ${does}`).join(', ');
      for (const { who, does } of done) {
        const surface = surfaces[who] as Connection;
        const attached = ada.surfaces.has(surface);
        if (does === 'detach') detach(surface);
        else if (does !== 'takeover') {
          if (!attached) attach(surface, does);
        } else {
          takeover(surface);
          if (attached && !(ada.primaries.size === 1 && ada.primaries.has(surface))) broken.push(`${path()}: a takeover did not make its surface the one primary`);
        }
        const controlling = surfaces.filter(controls);
        if (ada.primaries.size > 1) broken.push(`${path()}: ${ada.primaries.size} primaries`);
        if (controlling.length !== ada.primaries.size || controlling.some((each) => !ada.surfaces.has(each))) broken.push(`${path()}: who controls is not who is primary and connected`);
      }
      walked += 1;
      if (further > 0) for (const step of steps) walk([...done, step], further - 1);
    };
    walk([], 4);
    expect(broken).toEqual([]);
    expect(walked).toBe(1 + 12 + 12 ** 2 + 12 ** 3 + 12 ** 4);
  });
});

describe('through the real server', () => {
  const act = (seq: number) => ({ type: 'act' as const, seq, name: 'poke' });
  const events = (heard: ServerMessage[]) => heard.flatMap((message) => (message.type === 'event' ? [message] : []));

  it('a companion is welcomed as one, is told what happens as it happens and is refused at intake; after its takeover the old primary is told, and refused', async () => {
    const { connect: open } = world({ games: ['hub'], fixtures: ['surfaces'] });
    const primary = await connect(open(), { name: 'ada', surface: { kind: 'text', role: 'primary' } });
    const companion = await connect(open(), { session: primary.welcome.session, name: 'ada', surface: { kind: 'text', role: 'companion' } });
    expect([primary.welcome.role, companion.welcome.role]).toEqual(['primary', 'companion']);
    expect((await primary.request((seq) => ({ type: 'enter', seq, to: 'surfaces', as: 'play' }))).done.accepted).toBe(true);
    expect(companion.commands()?.commands.map((command) => command.name)).toEqual(['takeover']);
    expect((await companion.request(act)).done).toMatchObject({ accepted: false, reason: { kind: 'not-primary', surface: 'companion' } });
    expect((await companion.request((seq) => ({ type: 'leave', seq }))).done).toMatchObject({ accepted: false, reason: { kind: 'not-primary' } });

    const heard: ServerMessage[] = [];
    companion.listen((message) => heard.push(message));
    expect((await primary.request(act)).done.accepted).toBe(true);
    expect(events(heard)).toMatchObject([{ kind: 'add', data: { who: 'ada', from: 0, to: 1 } }]);

    expect((await companion.request((seq) => ({ type: 'takeover', seq }))).done.accepted).toBe(true);
    expect(primary.commands()?.commands.map((command) => command.name)).toEqual(['takeover']);
    expect((await primary.request(act)).done).toMatchObject({ accepted: false, reason: { kind: 'not-primary', surface: 'companion' } });
    expect((await companion.request(act)).done.accepted).toBe(true);

    const later = await connect(open(), { session: primary.welcome.session, name: 'ada', surface: { kind: 'text', role: 'primary' } });
    expect(later.welcome.role).toBe('companion');
    companion.close();
    const next = await connect(open(), { session: primary.welcome.session, name: 'ada', surface: { kind: 'text', role: 'primary' } });
    expect(next.welcome.role).toBe('primary');
  });

  it('a stage belongs to no session: it joins a Room by its code, is shown the public view and what the whole Room is told, and what it sends is refused', async () => {
    const { connect: open, threshold } = world({ games: ['hub'], fixtures: ['surfaces'] });
    const entered = await threshold('do', '--as', 'ada', 'enter surfaces');
    const code = / ([A-Z]{4}) · here:/.exec(entered.lines.join('\n'))?.[1] ?? '';
    const screen = await connect(open(), { surface: { kind: 'stage' } });
    expect([screen.welcome.session, screen.welcome.traveler, screen.welcome.role]).toEqual([undefined, undefined, undefined]);
    expect((await screen.request((seq) => ({ type: 'enter', seq, to: 'NOPE', as: 'watch' }))).done).toMatchObject({ accepted: false, reason: { kind: 'no-such-room', word: 'NOPE' } });
    expect((await screen.request((seq) => ({ type: 'enter', seq, to: 'surfaces', as: 'play' }))).done.accepted).toBe(false);
    expect((await screen.request((seq) => ({ type: 'enter', seq, to: code, as: 'watch' }))).done.accepted).toBe(true);
    expect(screen.view()?.blocks.map((block) => block.kind)).toEqual(['hall']);
    expect(screen.commands()?.commands).toEqual([]);

    const heard: ServerMessage[] = [];
    screen.listen((message) => heard.push(message));
    expect((await threshold('do', '--as', 'ada', 'shout', 'hoard', 'poke')).code).toBe(0);
    expect(events(heard).map((event) => event.data.text ?? event.data.metric)).toEqual(['ada shouts.', 'ada hides something.', 'score']);
    expect((await screen.request(act)).done).toMatchObject({ accepted: false, reason: { kind: 'not-primary', surface: 'stage' } });
    expect((await screen.request((seq) => ({ type: 'takeover', seq }))).done.accepted).toBe(false);
    expect((await threshold('do', '--as', 'ada', 'poke')).lines).toContain('score 1 → 2');
  });

  it('every command list says how a word that names both a traveler and a thing is taken — the setting wordNamingBoth, as it is at the Room: to a primary, to a companion, to a stage, and in what look --json prints', async () => {
    for (const [settings, value] of [[{}, 'refused'], [{ wordNamingBoth: 'thing' }, 'thing'], [{ wordNamingBoth: 'traveler' }, 'traveler']] as const) {
      const { connect: open, threshold } = world({ games: ['hub'], fixtures: ['surfaces'], settings });
      const primary = await connect(open(), { name: 'ada', surface: { kind: 'text', role: 'primary' } });
      const companion = await connect(open(), { session: primary.welcome.session, name: 'ada', surface: { kind: 'text', role: 'companion' } });
      const entered = await threshold('do', '--as', 'bo', 'enter surfaces');
      const code = / ([A-Z]{4}) · here:/.exec(entered.lines.join('\n'))?.[1] ?? '';
      const screen = await connect(open(), { surface: { kind: 'stage' } });
      expect((await screen.request((seq) => ({ type: 'enter', seq, to: code, as: 'watch' }))).done.accepted).toBe(true);
      expect([primary, companion, screen].map((surface) => surface.commands()?.wordNamingBoth)).toEqual([value, value, value]);
      expect((await threshold('look', '--as', 'bo', '--json')).lines.join('\n')).toContain(`"wordNamingBoth":"${value}"`);
    }
  });

  it('the backlog waits for a primary: a companion that is attached is told as it happens, and the next command of its session still prints what it missed', async () => {
    const { connect: open, threshold, home, url } = world({ games: ['hub'], fixtures: ['surfaces'] });
    const entered = await threshold('do', '--as', 'ada', 'enter surfaces');
    const code = / ([A-Z]{4}) · here:/.exec(entered.lines.join('\n'))?.[1] ?? '';
    await threshold('do', '--as', 'bo', `enter ${code}`);
    await threshold('do', '--as', 'ada', 'look');
    const companion = await connect(open(), { session: readProfile(home, 'ada').servers[url]?.session, name: 'ada', surface: { kind: 'text', role: 'companion' } });
    const heard: ServerMessage[] = [];
    companion.listen((message) => heard.push(message));
    await threshold('do', '--as', 'bo', 'poke');
    expect(events(heard)).toMatchObject([{ kind: 'add', data: { who: 'bo', to: 1 } }]);
    const next = await threshold('do', '--as', 'ada', 'look');
    expect(next.lines.join('\n')).toMatch(/since you last looked:.*bo: score 0 → 1/);
    expect(events(heard)).toHaveLength(1);
  });
});
