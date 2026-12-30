import { readdirSync } from 'node:fs';
import type { ClientMessage, ServerMessage } from '../../shared/wire';
import type { Clock } from '../clock';
import type { DiagnosticList } from '../diagnostics';
import type { Refusal, Room, Rooms } from '../rooms';

/** One question as it came off the wire. */
export type Asked = Extract<ClientMessage, { type: 'dev' }>;

/** What the dev channel reads: the Rooms of its server, its clock, the seed it was started with, its list of diagnostics, and the Rooms that have ended. */
export interface Held {
  readonly rooms: Rooms;
  readonly clock: Clock;
  readonly seed: number;
  /** The one list of the server's diagnostics: what the loader wrote, and what a unit has since shown to be a bug of its Game. */
  readonly diagnostics: DiagnosticList;
  /** The Rooms that have ended since the server started, the latest last: a Room is gone once it empties, and its result must still be readable. */
  readonly gone: Room[];
}

/** What the dev channel of a server reads. From here on it keeps every Room that ends. */
export function holdFor(rooms: Rooms, clock: Clock, seed: number, diagnostics: DiagnosticList): Held {
  const gone: Room[] = [];
  rooms.ended = (room) => void gone.push(room);
  return { rooms, clock, seed, diagnostics, gone };
}

/**
 * One question of the dev channel, the default export of `asks/<name>.ts`: what the server holds, as plain data, or
 * why there is no answer. It reads; only `advance` changes anything, and that is the clock.
 */
export type Question = (asked: Asked, held: Held) => { data: Record<string, unknown> } | { refusal: Refusal };

const folder = new URL('./asks/', import.meta.url);

/** Every question, found by its file: adding one adds a file there and edits none. */
const questions = new Map<string, Question>();
for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts')).sort()) {
  questions.set(file.slice(0, -'.ts'.length), ((await import(new URL(file, folder).href)) as { default: Question }).default);
}

/**
 * The dev channel: what one question is answered with — its `truth` and then its `done`, or a `done` that says why
 * not. A server that was not started for development holds nothing for it, and refuses every question.
 */
export function answer(asked: Asked, held: Held | undefined): ServerMessage[] {
  const refused = (reason: Refusal): ServerMessage[] => [{ type: 'done', re: asked.seq, accepted: false, reason }];
  if (held === undefined) return refused({ kind: 'no-dev-channel' });
  const question = questions.get(asked.ask);
  if (question === undefined) return refused({ kind: 'no-such-question', word: asked.ask, known: [...questions.keys()] });

  const answered = question(asked, held);
  if ('refusal' in answered) return refused(answered.refusal);
  return [
    { type: 'truth', re: asked.seq, about: asked.ask, data: answered.data },
    { type: 'done', re: asked.seq, accepted: true },
  ];
}
