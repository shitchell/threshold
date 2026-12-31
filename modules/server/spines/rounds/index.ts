import type { Command } from '../../../shared/commands';
import { travelerId } from '../../../shared/ids';
import type { Block } from '../../../shared/view';
import { setting } from '../../config';
import { players } from '../../dispatch/table';
import { holds } from '../../dispatch/when';
import { status, type Room } from '../../rooms';
import { milliseconds } from '../../rooms/settings';
import type { Traveler } from '../../sessions';
import answers from '../answers/rounds';
import type { Effect, Raised, Spine } from '../index';
import { answered, canPick, count, drawn, entry, fresh, inPlay, laid, of, open, ownCard, question, ranked, running, score, steps, weight, type Answered, type StepDef, type Table } from './flow';

const fx = (effect: string, given: Record<string, unknown> = {}): Effect => ({ ...given, effect });

/** The letter of the card at a place among a poll's choices: `A`, `B`, … */
const letter = (at: number) => String.fromCharCode(65 + at);

const duration = (written: string | undefined) => (written === undefined ? undefined : milliseconds(written));

/** The traveler of this name who is in the Room. */
const named = (room: Room, name: string | undefined) => [...room.present.keys()].find((traveler) => traveler.name === name);

const LOOK: Command = { name: 'look', label: 'look', slots: [] };

/** Whether a sealed step runs: a poll or an ask, whose scoreboard would tell the Room who was right. */
const sealed = (room: Room) => ['poll', 'ask'].includes(running(room)?.def.kind ?? '');

/** Whether the flow holds this traveler out: until its next round, where they came to play while this one ran; until the Room plays again, where they were eliminated to watch. */
const heldOut = (room: Room, traveler: Traveler): boolean => room.present.get(traveler) === 'playing' && (of(room).out.includes(traveler.name) || room.things.get(travelerId(traveler.name))?.out === true);

/** Whether this traveler plays the round that runs: they play in a Room that has begun and not ended, and are not held out of the round. */
function plays(room: Room, traveler: Traveler): boolean {
  return status(room) === 'playing' && room.present.get(traveler) === 'playing' && !heldOut(room, traveler);
}

/** Whether this traveler watches the round that runs: they watch the Room, or are held out of the round. */
function watches(room: Room, traveler: Traveler): boolean {
  return status(room) === 'playing' && (room.present.get(traveler) === 'watching' || heldOut(room, traveler));
}

/** What this traveler's pick weighs in a poll: 1 for one who plays the round; for one who watches it the poll's `audience`, which is 0 where the poll has none — no vote. */
function weighs(room: Room, traveler: Traveler, poll: StepDef): number {
  if (plays(room, traveler)) return 1;
  return watches(room, traveler) && typeof poll.audience === 'number' ? Math.max(0, poll.audience) : 0;
}

/** The action that moves the flow on from where it stands now: it does nothing once the flow has moved. The end of a sealed step releases what the step sealed. */
function next(room: Room): Raised {
  const { round, at, shown } = of(room);
  return { name: 'next', data: { round, at, shown }, ...(sealed(room) ? { releases: true as const } : {}) };
}

/** Whether the running step is over before its clock: its `until` holds, or of those who play the round and are here, nobody can still make its own act — an ask has everyone's answer, a poll nobody who can still pick. */
function over(room: Room): boolean {
  const now = running(room);
  if (now === undefined) return false;
  const playing = inPlay(room);
  if (now.def.until !== undefined && holds(now.def.until, playing)) return true;
  const away = new Set([...room.away].map((traveler) => traveler.name));
  const here = playing.filter((row) => !away.has(row.name));
  if (now.def.kind === 'ask') return !here.some((row) => !answered(room, row.name, now.id));
  return now.def.kind === 'poll' && !here.some((row) => canPick(room, row, now.def));
}

/** How many of those who play the round have answered the step of this id, and how many they are. */
function tally(room: Room, step: string): { answered: number; of: number } {
  const playing = inPlay(room);
  return { answered: playing.filter((row) => answered(room, row.name, step)).length, of: playing.length };
}

/** Who picked the card that shows an answer, in the order the flow holds their picks. */
const pickers = (room: Room, { card }: Answered): string[] => Object.entries(of(room).picks).flatMap(([who, cards]) => (card !== undefined && cards.includes(card) ? [who] : []));

/** What the picks an answer got weigh together. */
const votes = (room: Room, answer: Answered): number => pickers(room, answer).reduce((sum, who) => sum + weight(of(room), who), 0);

/** The beat of a reveal that paces itself, in milliseconds. */
const beat = (room: Room) => milliseconds(setting(room.node, 'revealBeat')) ?? 0;

/** `shown`, raised about the author of each of these answers, with the weight of the picks it got as the amount. */
function showing(room: Room, answers: Answered[]): Raised[] {
  return answers.map((answer) => {
    const who = named(room, answer.who);
    return { name: 'shown', ...(who === undefined ? {} : { who }), data: { amount: votes(room, answer) } };
  });
}

/** What a reveal shows of the round: the right card, each traveler's picks with what the round brought them, and the round's answers, each with who picked it and what those picks weigh. */
function table(room: Room): Table {
  const flow = of(room);
  const [right] = flow.right === undefined ? [] : laid(room, [flow.right]);
  return {
    ...(flow.answers.length === 0 ? {} : { answers: flow.answers.map((answer) => ({ ...answer, picks: pickers(room, answer), weight: votes(room, answer) })) }),
    ...(right === undefined ? {} : { right }),
    rows: players(room).map((row) => {
      const cards = flow.picks[row.name] ?? [];
      return { who: row.name, cards, ...(flow.right === undefined ? {} : { right: cards.includes(flow.right) }), gained: score(row) - (flow.before[row.name] ?? score(row)) };
    }),
  };
}

/** What the effect `step` is given for the step at this place: its cards — a poll over an earlier `ask` step's answers has one for each, in a drawn order, unsigned — its table, and its clock where it has one. A reveal with no clock of its own holds one beat for each answer, and shows the first as it begins; one with a clock shows them all. */
function beginning(room: Room, at: number, id: string, def: StepDef): Record<string, unknown> {
  const base = { at, step: id, kind: def.kind ?? 'bare', time: room.time() };
  const waited = inPlay(room).flatMap((row) => named(room, row.name) ?? []);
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
        ? drawn(room, at, def.choices).map(({ who, text }, place) => ({ id: letter(place), name: text, by: who }))
        : (Array.isArray(choices) ? choices : []).map((name, place) => ({ id: letter(place), name: String(name) })),
    from: typeof def.choices === 'string' ? def.choices : undefined,
    of: def.of,
    right: typeof right === 'number' ? letter(right) : undefined,
    before: Object.fromEntries(players(room).map((row) => [row.name, score(row)])),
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

/** What the spine does about an answer to the running ask: the step's `accept` is asked first, and what it turns away is refused in its words; else the answer is sealed. What `accept` throws refuses this one batch, as a rule's does. */
function answering(who: Traveler, id: string, def: StepDef, given: unknown): Effect[] {
  const text = typeof given === 'string' ? given.trim() : '';
  const verdict: unknown = text === '' || typeof def.accept !== 'function' ? true : (def.accept as (text: string) => unknown)(text);
  if (verdict !== true) return [fx('refuse', typeof verdict === 'string' ? { message: verdict } : {})];
  return [fx('answer', { who: who.name, text, step: id })];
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
 * `round`, `step`, `beat`, `answer`, `pick`, `weigh`, `out`, `look`; `answered` changes nothing and says how many have. Its scoreboard is on every surface but while a sealed step runs: then a
 * traveler's surface shows their prompt, and `look` puts the scoreboard on it, as that surface may read it.
 */
const rounds: Spine = {
  answers,
  validate: () => [],

  start: (room) => {
    room.flow = { ...room.flow, rounds: fresh(room) };
  },

  /** The running step's own input: an ask's from whoever plays the round, a poll's from whoever's pick weighs anything. */
  inputs: (room, traveler) => {
    const now = running(room);
    const takes = now !== undefined && (now.def.kind === 'ask' ? plays(room, traveler) : now.def.kind === 'poll' && weighs(room, traveler, now.def) > 0);
    return [...(takes ? [now.label] : []), LOOK.name];
  },

  /**
   * An answer to the running ask, or a pick in the running poll: `right` or `wrong` where the poll has a right card,
   * about the thing the card of that letter is; and otherwise `pick`, about the author of the answer the card shows —
   * the card's thing, where it shows none — with what the pick weighs as its amount. What it does is sealed until the step ends.
   */
  handle: (room, input) => {
    const now = running(room);
    if (input.name === LOOK.name) return sealed(room) ? [{ name: 'look', who: input.who }] : [];
    if (now === undefined) return [];
    if (now.def.kind === 'ask') return [{ name: 'answer', who: input.who, data: { text: input.text, ask: now.id }, sealed: true }];
    const { right, answers: sealedSoFar } = of(room);
    const card = input.target;
    if (right !== undefined) return [{ name: card === right ? 'right' : 'wrong', who: input.who, data: { target: card, card, poll: now.id }, sealed: true }];
    const author = sealedSoFar.find((answer) => answer.card !== undefined && answer.card === card)?.who;
    return [{ name: 'pick', who: input.who, data: { target: author === undefined ? card : travelerId(author), amount: weighs(room, input.who, now.def), card, poll: now.id }, sealed: true }];
  },

  own: (room, { name, who, data = {} }) => {
    const flow = of(room);
    if (name === 'next') return data.round === flow.round && data.at === flow.at && data.shown === flow.shown ? advance(room) : [];
    if (name === 'look') return who !== undefined && sealed(room) ? [fx('look', { who: who.name })] : [];
    if (name === 'enter') return who !== undefined && flow.round >= 0 && room.outcome === undefined ? [fx('out', { who: who.name })] : [];
    if (name === 'shown') return [fx('cue', { name: 'shown' })];
    const now = running(room);
    if (name === 'answered') return now?.def.kind === 'ask' ? [fx('answered', tally(room, now.id))] : [];
    if (who === undefined || now === undefined) return [];
    if (now.def.kind === 'ask') return data.ask === now.id ? answering(who, now.id, now.def, data.text) : [];
    if (now.def.kind !== 'poll' || data.poll !== now.id) return [];
    const costs = plays(room, who) ? now.def.costs : undefined;
    const pick = fx('pick', { who: who.name, card: data.card, again: costs !== undefined, notOwn: now.def.notOwn === true, weight: weighs(room, who, now.def), ...(flow.right === undefined ? {} : { right: data.card === flow.right }) });
    return [...(costs === undefined ? [] : [fx('add', { to: travelerId(who.name), metric: costs, by: -1 })]), pick];
  },

  /** What follows a batch. A step ends, too, when the Room gets its result while it runs: so a sealed step releases what it sealed. An answer that was sealed is followed by `answered`, which no step seals: the Room is told how many have answered, and no word of the answer. */
  after: (room, { action, applied }) => {
    if (status(room) !== 'playing') return status(room) === 'resolved' && running(room) !== undefined ? [next(room)] : [];
    const flow = of(room);
    const did = (effect: string) => applied.some((each) => each.effect === effect);
    if (action.name === 'start') return flow.round < 0 ? [next(room)] : [];
    if (action.name === 'next' && did('round')) return [{ name: 'round' }];
    if (action.name === 'next' && running(room)?.def.kind === 'reveal') return did('step') ? showing(room, flow.answers.slice(0, flow.shown)) : did('beat') ? showing(room, flow.answers.slice(flow.shown - 1, flow.shown)) : [];
    if (action.name === 'next') return did('step') && over(room) ? [next(room)] : [];
    if (action.name === 'round') return flow.at === -1 ? [next(room)] : [];
    if (action.name === 'answer') return did('answer') ? [{ name: 'answered' }] : [];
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

  out: (room, traveler) => status(room) === 'playing' && heldOut(room, traveler),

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
    if (now?.def.kind === 'ask') {
      const asked = question(room, flow.at, now.def);
      const yours = traveler === undefined ? undefined : flow.answers.find((answer) => answer.step === now.id && answer.who === traveler.name)?.text;
      blocks.push({ kind: 'ask', ...(asked === undefined ? {} : { question: asked }), ...tally(room, now.id), ...(yours === undefined ? {} : { yours }) });
    }
    if (now?.def.kind === 'poll') {
      const asked = now.def.question ?? entry(room)?.question;
      const cards = laid(room, flow.cards);
      const picked = traveler === undefined ? [] : (flow.picks[traveler.name] ?? []);
      blocks.push({ kind: 'poll', ...(typeof asked === 'string' ? { question: asked } : {}), cards, ...(now.def.of === undefined ? {} : { of: now.def.of }), picked });
    }
    if (now?.def.kind === 'reveal' && flow.table !== undefined) blocks.push({ kind: 'reveal', ...flow.table, ...(flow.table.answers === undefined ? {} : { answers: flow.table.answers.slice(0, flow.shown) }) });
    const board = !sealed(room) || traveler === undefined || flow.looking.includes(traveler.name);
    return [header, ...blocks, ...(board ? [{ kind: 'scores', rows: scores }] : [])];
  },

  /**
   * The running step's command. An ask's, with its text, for one who plays the round and has not answered it. A poll's,
   * for one whose pick weighs anything, with the cards they have not picked: the Room lists it where its dry run is accepted.
   * Where nobody may pick their own answer, the card that shows theirs is the slot's `own`: known there, and not offered.
   * A card of the poll that a blow broke is the slot's `gone`, until the next cards are laid.
   */
  commands: (room, traveler) => {
    const now = running(room);
    if (now?.def.kind === 'ask') return plays(room, traveler) && !answered(room, traveler.name, now.id) ? [{ name: now.label, label: now.label, slots: [{ slot: 'text' }] }, LOOK] : [LOOK];
    if (now?.def.kind !== 'poll' || weighs(room, traveler, now.def) <= 0) return [LOOK];
    const options = laid(room, open(room, traveler.name, now.def));
    const own = now.def.notOwn === true ? laid(room, of(room).cards.filter((card) => ownCard(room, traveler.name, card))) : [];
    const gone = of(room).cards.flatMap((card) => {
      const row = room.things.has(card) ? undefined : room.broken.get(card);
      return row === undefined ? [] : [{ id: card, name: row.name }];
    });
    const command: Command = { name: now.label, label: now.label, slots: [{ slot: 'target', options, ...(own.length === 0 ? {} : { own }), ...(gone.length === 0 ? {} : { gone }) }] };
    return options.length === 0 ? [LOOK] : [command, LOOK];
  },
};

export default rounds;
