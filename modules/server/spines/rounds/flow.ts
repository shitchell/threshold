import { players, type Row } from '../../dispatch/table';
import type { When } from '../../dispatch/when';
import { seeded } from '../../random';
import type { Room } from '../../rooms';

/** One step as a Game writes it, as far as `rounds` reads it. */
export interface StepDef {
  kind?: 'ask' | 'poll' | 'reveal';
  label?: string;
  lasts?: string;
  until?: When;
  on?: Record<string, unknown>;
  question?: unknown;
  choices?: unknown;
  right?: number;
  costs?: string;
  of?: string;
  notOwn?: boolean;
  audience?: number;
  accept?: unknown;
  interpret?: Record<string, unknown>;
}

/** One answer of the round, as an `ask` step sealed it: its author, its text, the id of the step, and the letter of the card that shows it while the cards of a poll over that step are laid out. */
export interface Answered {
  who: string;
  text: string;
  step: string;
  card?: string;
}

/** What a reveal shows of the poll before it: the right card, and for each traveler what they picked and what it brought. A card is named by its letter. */
export interface Table {
  right?: { id: string; name: string };
  rows: { who: string; cards: string[]; right?: boolean; gained: number }[];
  /** The round's answers, each with its author, who picked it and what those picks weigh together, where the round has any. */
  answers?: (Answered & { picks: string[]; weight: number })[];
}

/** The clock of the running step, as data: the Room starts the real one once the unit that began the step is kept. */
export interface Timed {
  /** The count of clocks this flow has asked for: what the Room knows this one by. */
  n: number;
  ms: number;
  /** The longest allowance among those the step waits for: the clock starts that much later. */
  late: number;
  /** The Room's time when the step began. */
  at: number;
}

/** What `rounds` knows of a Room: plain data, kept in the Room and changed by its own effects alone. */
export interface Flow {
  /** The round that runs, counted from 0; -1 until the first is raised. */
  round: number;
  /** Which entry of `each` each round is about, round by round. */
  order: number[];
  /** The place among the round's steps of the one that runs: -1 before the first, their count after the last. */
  at: number;
  /** The letters of the cards of the round's poll, in order: what the flow knows a card by, and a surface shows and sends. */
  cards: string[];
  /** The letter of the right card, where the poll has one. */
  right?: string;
  /** The letters of the cards each traveler picked in the round's poll, by their name, in the order they picked. */
  picks: Record<string, string[]>;
  /** What each traveler's pick in the round's poll weighed as they made it, by their name: 1 for one who plays the round, the poll's `audience` for one who watches it. */
  weights: Record<string, number>;
  /** What `weigh` has multiplied each traveler's pick in the round's poll by, by their name. */
  weighed: Record<string, number>;
  /** The id of the poll that runs, while one does. */
  poll?: string;
  /** Who has finished the running step. */
  done: string[];
  /** Who is held out until the next round: they came while this one ran. */
  out: string[];
  /** Who asked, with `look`, for the scoreboard while a sealed step runs: it is on their surface until the step ends. */
  looking: string[];
  /** Each traveler's score as the round's poll began. */
  before: Record<string, number>;
  /** The round's answers: in the order they were sealed, and those a poll has laid out first, in the order of their cards. */
  answers: Answered[];
  /** How many of the round's answers the running reveal has shown. */
  shown: number;
  /** What the order of a poll's cards over the answers is drawn from: drawn once, by the Room's dice, as the Room opened. */
  seed: number;
  table?: Table;
  clock?: Timed;
  clocks: number;
}

export const of = (room: Room): Flow => room.flow.rounds as Flow;

/**
 * The id of the thing a card is, by its letter. It holds a control character, which no name holds (`Sessions.attach`),
 * and a traveler's id is their name: so a card and a traveler are never one thing of a Room, whatever a traveler is called.
 */
export const cardId = (letter: string): string => `\u001f${letter}`;

/** Of the cards of these letters, those that are in the Room: each by its letter, with its wording. */
export function laid(room: Room, letters: string[]): { id: string; name: string }[] {
  return letters.flatMap((letter) => {
    const row = room.things.get(cardId(letter));
    return row === undefined ? [] : [{ id: letter, name: row.name }];
  });
}

/** The round's steps, in order, each with its id. */
export const steps = (room: Room): [string, StepDef][] => Object.entries((room.game.def?.rounds?.steps ?? {}) as Record<string, StepDef>);

/** The step that runs now, where one does. */
export function running(room: Room): { id: string; def: StepDef; label: string } | undefined {
  const [id, def] = steps(room)[of(room).at] ?? [];
  return id === undefined || def === undefined ? undefined : { id, def, label: def.label ?? id };
}

/** The entries of `each`, in the order the Game wrote them. */
function entries(room: Room): unknown[] {
  const each: unknown = room.game.def?.rounds?.each;
  if (Array.isArray(each)) return each;
  const drawn: unknown = (each as { draw?: unknown } | undefined)?.draw;
  return Array.isArray(drawn) ? drawn : [];
}

/** How many rounds the Game has: its `count`, or one per entry of `each`, or one. */
export const count = (room: Room): number => room.game.def?.rounds?.count ?? Math.max(1, entries(room).length);

/** This round's entry of `each`: a question alone reads as an entry that holds it. */
export function entry(room: Room): Record<string, unknown> | undefined {
  const { order, round } = of(room);
  const found = entries(room)[order[round % Math.max(1, order.length)] ?? -1];
  return typeof found === 'string' ? { question: found } : (found as Record<string, unknown> | undefined);
}

/** A flow as a Room that opens has it: no round yet, and the entries in order, or drawn by the Room's dice without repeats. */
export function fresh(room: Room): Flow {
  const order = entries(room).map((_, at) => at);
  const each: unknown = room.game.def?.rounds?.each;
  if (each !== undefined && !Array.isArray(each)) {
    for (let at = order.length - 1; at > 0; at -= 1) {
      const other = Math.floor(room.random() * (at + 1));
      [order[at], order[other]] = [order[other] as number, order[at] as number];
    }
  }
  return { round: -1, order, at: -1, cards: [], picks: {}, weights: {}, weighed: {}, done: [], out: [], looking: [], before: {}, answers: [], shown: 0, seed: Math.floor(room.random() * 2 ** 31), clocks: 0 };
}

export const score = (row: Row): number => (typeof row.values.score === 'number' ? row.values.score : 0);

/** Who the round is played by: everyone who plays, but those held out until the next round. */
export const inPlay = (room: Room): Row[] => players(room).filter((row) => !of(room).out.includes(row.id));

/** Those who play, the highest score first; of two with one score, the one who sat down first. */
export const ranked = (room: Room): Row[] => [...players(room)].sort((a, b) => score(b) - score(a));

/** A list in an order these dice draw. */
function shuffled<Each>(list: readonly Each[], dice: () => number): Each[] {
  const order = [...list];
  for (let place = order.length - 1; place > 0; place -= 1) {
    const other = Math.floor(dice() * (place + 1));
    [order[place], order[other]] = [order[other] as Each, order[place] as Each];
  }
  return order;
}

/** The answers that the step of this id sealed this round, in the order a poll at this place lays them out: drawn from the flow's seed, the round and the place, so the same poll draws the same order however often it is asked. */
export function drawn(room: Room, at: number, step: string): Answered[] {
  const flow = of(room);
  return shuffled(flow.answers.filter((answer) => answer.step === step), seeded(flow.seed + flow.round * 1009 + at));
}

/** Whether this traveler has answered the step of this id this round. */
export const answered = (room: Room, who: string, step: string): boolean => of(room).answers.some((answer) => answer.who === who && answer.step === step);

/**
 * What the step at this place asks: its own question — where it gives a list to draw from, one of the list, in an
 * order drawn from the flow's seed and the place, so that no question comes again before each was asked — and with
 * none of its own, the question of the round's entry.
 */
export function question(room: Room, at: number, step: StepDef): string | undefined {
  const flow = of(room);
  if (typeof step.question === 'string') return step.question;
  const list: unknown = (step.question as { draw?: unknown } | undefined)?.draw;
  if (Array.isArray(list) && list.length > 0) return String(shuffled(list, seeded(flow.seed + (at + 1) * 7919))[Math.max(0, flow.round) % list.length]);
  const asked = entry(room)?.question;
  return typeof asked === 'string' ? asked : undefined;
}

/** What this traveler's pick weighs in the round's poll: what it weighed as they made it, times what `weigh` gave it; nothing, where they made none. */
export const weight = (flow: Flow, who: string): number => (flow.weights[who] ?? 0) * (flow.weighed[who] ?? 1);

/** Whether a card shows this traveler's own answer. */
export const ownCard = (room: Room, who: string, card: string): boolean => of(room).answers.some((answer) => answer.card === card && answer.who === who);

/** The cards of the running poll this traveler may still pick: those that are there, that they have not picked, and where nobody may pick their own answer, not theirs. */
export function open(room: Room, who: string, step: StepDef): string[] {
  const flow = of(room);
  const picked = flow.picks[who] ?? [];
  return flow.cards.filter((card) => room.things.has(cardId(card)) && !picked.includes(card) && !(step.notOwn === true && ownCard(room, who, card)));
}

/** Whether this traveler can still pick in the running poll: not finished, a card left they may pick, and where a pick costs, something to pay with; where it costs nothing, one pick. */
export function canPick(room: Room, row: Row, step: StepDef): boolean {
  const flow = of(room);
  const picked = flow.picks[row.id] ?? [];
  if (flow.done.includes(row.id) || open(room, row.id, step).length === 0) return false;
  return step.costs === undefined ? picked.length === 0 : Number(row.values[step.costs] ?? 0) > 0;
}
