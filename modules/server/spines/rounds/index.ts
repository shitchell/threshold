import type { Command } from '../../../shared/commands';
import type { Block } from '../../../shared/view';
import { setting } from '../../config';
import { players } from '../../dispatch/table';
import { holds } from '../../dispatch/when';
import { status, type Room } from '../../rooms';
import { milliseconds } from '../../rooms/settings';
import type { Traveler } from '../../sessions';
import answers from '../answers/rounds';
import type { Effect, Raised, Spine } from '../index';
import { canPick, cardId, count, drawn, entry, fresh, inPlay, laid, of, open, ranked, running, score, steps, type Answered, type StepDef, type Table } from './flow';

const fx = (effect: string, given: Record<string, unknown> = {}): Effect => ({ ...given, effect });

/** The letter of the card at a place among a poll's choices: `A`, `B`, … */
const letter = (at: number) => String.fromCharCode(65 + at);

const duration = (written: string | undefined) => (written === undefined ? undefined : milliseconds(written));

/** The traveler of this name who is in the Room. */
const named = (room: Room, name: string | undefined) => [...room.present.keys()].find((traveler) => traveler.name === name);

const LOOK: Command = { name: 'look', label: 'look', slots: [] };

/** Whether a sealed step runs: a poll or an ask, whose scoreboard would tell the Room who was right. */
const sealed = (room: Room) => ['poll', 'ask'].includes(running(room)?.def.kind ?? '');

/** Whether this traveler plays the round that runs: they play in a Room that has begun and not ended, and are not held out of the round. */
function plays(room: Room, traveler: Traveler): boolean {
  return status(room) === 'playing' && room.present.get(traveler) === 'playing' && !of(room).out.includes(traveler.name);
}

/** The action that moves the flow on from where it stands now: it does nothing once the flow has moved. The end of a sealed step releases what the step sealed. */
function next(room: Room): Raised {
  const { round, at, shown } = of(room);
  return { name: 'next', data: { round, at, shown }, ...(sealed(room) ? { releases: true as const } : {}) };
}

/** Whether the running step is over before its clock: its `until` holds, or it is a poll and nobody who is here can still pick. */
function over(room: Room): boolean {
  const now = running(room);
  if (now === undefined) return false;
  const playing = inPlay(room);
  if (now.def.until !== undefined && holds(now.def.until, playing)) return true;
  const away = new Set([...room.away].map((traveler) => traveler.name));
  return now.def.kind === 'poll' && !playing.some((row) => !away.has(row.id) && canPick(room, row, now.def));
}

/** Who picked the card that shows an answer, in seat order. */
const pickers = (room: Room, { card }: Answered): string[] => Object.entries(of(room).picks).flatMap(([who, cards]) => (card !== undefined && cards.includes(card) ? [who] : []));

/** The beat of a reveal that paces itself, in milliseconds. */
const beat = (room: Room) => milliseconds(setting(room.node, 'revealBeat')) ?? 0;

/** `shown`, raised about the author of each of these answers, with the picks it got as the amount. */
function showing(room: Room, answers: Answered[]): Raised[] {
  return answers.map((answer) => {
    const who = named(room, answer.who);
    return { name: 'shown', ...(who === undefined ? {} : { who }), data: { amount: pickers(room, answer).length } };
  });
}

/** What a reveal shows of the round: the right card, each traveler's picks with what the round brought them, and the round's answers, each with who picked it. */
function table(room: Room): Table {
  const flow = of(room);
  const [right] = flow.right === undefined ? [] : laid(room, [flow.right]);
  return {
    ...(flow.answers.length === 0 ? {} : { answers: flow.answers.map((answer) => ({ ...answer, picks: pickers(room, answer) })) }),
    ...(right === undefined ? {} : { right }),
    rows: players(room).map((row) => {
      const cards = flow.picks[row.id] ?? [];
      return { who: row.id, cards, ...(flow.right === undefined ? {} : { right: cards.includes(flow.right) }), gained: score(row) - (flow.before[row.id] ?? score(row)) };
    }),
  };
}

/** What the effect `step` is given for the step at this place: its cards — a poll over an earlier step's answers has one for each, in a drawn order, unsigned — its table, and its clock where it has one. A reveal with no clock of its own holds one beat for each answer, and shows the first as it begins; one with a clock shows them all. */
function beginning(room: Room, at: number, id: string, def: StepDef): Record<string, unknown> {
  const base = { at, step: id, kind: def.kind ?? 'bare', time: room.time() };
  const waited = inPlay(room).flatMap((row) => named(room, row.id) ?? []);
  const late = Math.max(0, ...waited.map((traveler) => room.allowance(traveler)));
  if (def.kind === 'reveal') {
    const answers = of(room).answers.length;
    return { ...base, table: table(room), shown: def.lasts === undefined ? Math.min(1, answers) : answers, lasts: duration(def.lasts) ?? beat(room), late: 0 };
  }
  if (def.kind !== 'poll') return { ...base, lasts: duration(def.lasts), late };
  const about = entry(room);
  const choices: unknown = Array.isArray(def.choices) ? def.choices : about?.choices;
  const right = def.right ?? about?.right;
  return {
    ...base,
    cards:
      typeof def.choices === 'string'
        ? drawn(room, at).map(({ who, text }, place) => ({ id: letter(place), name: text, by: who }))
        : (Array.isArray(choices) ? choices : []).map((name, place) => ({ id: letter(place), name: String(name) })),
    of: def.of,
    right: typeof right === 'number' ? letter(right) : undefined,
    before: Object.fromEntries(players(room).map((row) => [row.id, score(row)])),
    lasts: duration(def.lasts),
    late,
  };
}

/** The flow's next move, as effects: in a Room that has its result, no step runs any more; else the next answer of a reveal that paces itself; then the round's next step; after its last, the next round; after the last round, the result, ranked by score. */
function advance(room: Room): Effect[] {
  const flow = of(room);
  const all = steps(room);
  if (room.outcome !== undefined) return [fx('step', { at: all.length, step: '', time: room.time() })];
  const now = running(room)?.def;
  if (now?.kind === 'reveal' && now.lasts === undefined && flow.shown < flow.answers.length) return [fx('beat', { lasts: beat(room), time: room.time() })];
  const [id, def] = all[flow.at + 1] ?? [];
  if (flow.round >= 0 && id !== undefined && def !== undefined) return [fx('step', beginning(room, flow.at + 1, id, def))];
  if (flow.round + 1 < count(room)) return [fx('round', { round: flow.round + 1, of: count(room) })];
  const rows = ranked(room);
  const ranks = [...new Set(rows.map(score))].map((points) => rows.filter((row) => score(row) === points).map((row) => row.id));
  const [top = []] = ranks;
  const outcome = { ...(top.length === 1 ? { winner: top[0] } : { winners: top }), ranks: ranks.map((tied) => (tied.length === 1 ? (tied[0] as string) : tied)) };
  return [fx('step', { at: all.length, step: '', time: room.time() }), fx('resolve', { outcome })];
}

/** The seconds the running step's clock has left for this traveler: theirs starts late by their allowance. Infinity with no clock. */
function left(room: Room, traveler: Traveler | undefined, capped: boolean): number {
  const { clock } = of(room);
  if (clock === undefined) return Infinity;
  const allowance = traveler === undefined ? 0 : Math.min(room.allowance(traveler), clock.late);
  const runs = clock.at + allowance + clock.ms - room.time();
  return Math.max(0, capped ? Math.min(clock.ms, runs) : runs) / 1000;
}

/**
 * `rounds`: a lobby, then round after round, each its steps in order, each step on its own clock; after the last round
 * the result, ranked by score. What it knows of a Room is in that Room's `flow`, and only its own effects change it:
 * `round`, `step`, `beat`, `answer`, `pick`, `out`, `look`. Its scoreboard is on every surface but while a sealed step runs: then a
 * traveler's surface shows their prompt, and `look` puts the scoreboard on it, as that surface may read it.
 */
const rounds: Spine = {
  answers,
  validate: () => [],

  start: (room) => {
    room.flow = { ...room.flow, rounds: fresh(room) };
  },

  inputs: (room, traveler) => {
    const now = running(room);
    return [...(now?.def.kind === 'poll' && plays(room, traveler) ? [now.label] : []), LOOK.name];
  },

  /** A pick in the running poll: `right` or `wrong` where the poll has a right card, and otherwise `pick`. It is about the thing the card of that letter is. What it does is sealed until the step ends. */
  handle: (room, input) => {
    const now = running(room);
    if (input.name === LOOK.name) return sealed(room) ? [{ name: 'look', who: input.who }] : [];
    if (now === undefined) return [];
    const { right } = of(room);
    const card = input.target;
    const name = right === undefined ? 'pick' : card === right ? 'right' : 'wrong';
    return [{ name, who: input.who, data: { target: card === undefined ? undefined : cardId(card), card, poll: now.id }, sealed: true }];
  },

  own: (room, { name, who, data = {} }) => {
    const flow = of(room);
    if (name === 'next') return data.round === flow.round && data.at === flow.at && data.shown === flow.shown ? advance(room) : [];
    if (name === 'look') return who !== undefined && sealed(room) ? [fx('look', { who: who.name })] : [];
    if (name === 'enter') return who !== undefined && flow.round >= 0 && room.outcome === undefined ? [fx('out', { who: who.name })] : [];
    const now = running(room);
    if (who === undefined || now?.def.kind !== 'poll' || data.poll !== now.id) return [];
    const { costs } = now.def;
    const pick = fx('pick', { who: who.name, card: data.card, again: costs !== undefined, notOwn: now.def.notOwn === true, ...(flow.right === undefined ? {} : { right: data.card === flow.right }) });
    return [...(costs === undefined ? [] : [fx('add', { to: who.name, metric: costs, by: -1 })]), pick];
  },

  /** What follows a batch. A step ends, too, when the Room gets its result while it runs: so a sealed step releases what it sealed. */
  after: (room, { action, applied }) => {
    if (status(room) !== 'playing') return status(room) === 'resolved' && running(room) !== undefined ? [next(room)] : [];
    const flow = of(room);
    const did = (effect: string) => applied.some((each) => each.effect === effect);
    if (action.name === 'start') return flow.round < 0 ? [next(room)] : [];
    if (action.name === 'next' && did('round')) return [{ name: 'round' }];
    if (action.name === 'next' && running(room)?.def.kind === 'reveal') return did('step') ? showing(room, flow.answers.slice(0, flow.shown)) : did('beat') ? showing(room, flow.answers.slice(flow.shown - 1, flow.shown)) : [];
    if (action.name === 'next') return did('step') && over(room) ? [next(room)] : [];
    if (action.name === 'round') return flow.at === -1 ? [next(room)] : [];
    return over(room) ? [next(room)] : [];
  },

  now: (room, who) => {
    const now = running(room);
    return {
      round: Math.max(0, of(room).round),
      step: now?.id ?? '',
      entry: entry(room),
      left: left(room, named(room, who), true),
      ...(now?.def.on === undefined ? {} : { on: { label: `rounds.steps.${now.id}.on`, rules: now.def.on } }),
      ...(now?.def.interpret === undefined ? {} : { interpret: now.def.interpret }),
    };
  },

  clocks: (room) => {
    const { clock } = of(room);
    return clock === undefined || status(room) !== 'playing' ? [] : [{ name: 'step', token: clock.n, ms: clock.ms, late: clock.late, raised: next(room) }];
  },

  /** A step that waited only for whoever has gone away or has left is over. */
  gone: (room) => (status(room) === 'playing' && over(room) ? [next(room)] : []),

  view: (room, traveler) => {
    const flow = of(room);
    const [min = 1, max] = room.game.players ?? [];
    if (status(room) === 'lobby') {
      const playing = [...room.present.values()].filter((presence) => presence === 'playing').length;
      return [{ kind: 'lobby', game: room.game.id, code: room.code, playing, min, ...(max === undefined ? {} : { max }) }];
    }
    const scores = ranked(room).map((row) => ({ name: row.name, score: score(row) }));
    if (status(room) === 'resolved') return [{ kind: 'results', rows: scores }];
    const now = running(room);
    const { clock } = flow;
    const late = traveler === undefined || clock === undefined ? 0 : Math.min(room.allowance(traveler), clock.late);
    const timed = clock === undefined ? {} : { lasts: clock.ms / 1000, left: Math.ceil(left(room, traveler, false)), ...(late > 0 ? { late: late / 1000 } : {}) };
    const header: Block = { kind: 'round', round: flow.round + 1, of: count(room), ...(now === undefined ? {} : { step: now.label }), ...timed };
    const blocks: Block[] = [];
    if (now?.def.kind === 'poll') {
      const question = now.def.question ?? entry(room)?.question;
      const cards = laid(room, flow.cards);
      const picked = traveler === undefined ? [] : (flow.picks[traveler.name] ?? []);
      blocks.push({ kind: 'poll', ...(typeof question === 'string' ? { question } : {}), cards, ...(now.def.of === undefined ? {} : { of: now.def.of }), picked });
    }
    if (now?.def.kind === 'reveal' && flow.table !== undefined) blocks.push({ kind: 'reveal', ...flow.table, ...(flow.table.answers === undefined ? {} : { answers: flow.table.answers.slice(0, flow.shown) }) });
    const board = !sealed(room) || traveler === undefined || flow.looking.includes(traveler.name);
    return [header, ...blocks, ...(board ? [{ kind: 'scores', rows: scores }] : [])];
  },

  /** The running poll's command for one who plays the round, with the cards they have not picked: the Room lists it where its dry run is accepted. */
  commands: (room, traveler) => {
    const now = running(room);
    if (now?.def.kind !== 'poll' || !plays(room, traveler)) return [LOOK];
    const options = laid(room, open(room, traveler.name, now.def));
    const command: Command = { name: now.label, label: now.label, slots: [{ slot: 'target', options }] };
    return options.length === 0 ? [LOOK] : [command, LOOK];
  },
};

export default rounds;
