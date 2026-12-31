import { createHash } from 'node:crypto';
import type { Session } from '../shared/client';
import { list } from '../shared/commands';
import type { ServerMessage } from '../shared/wire';
import { say, type Viewer } from '../shared/words';
import { readProfile, writeProfile } from './files';
import type { Io } from './io';
import type { Joined } from './join';

type View = NonNullable<ReturnType<Session['view']>>;
type Commands = NonNullable<ReturnType<Session['commands']>>;
type Block = View['blocks'][number];

/** How each kind of block is laid out as lines, for the traveler named `you`. */
const layouts: Record<string, (block: Block, you: string | undefined) => string[]> = {
  hall: (block, you) => {
    const hall = block as Block & { realm: string; game: string; code: string; here: { name: string }[]; watching: { name: string }[] };
    const names = (travelers: { name: string }[]) => travelers.map(({ name }) => (name === you ? `${name} (you)` : name)).join(' · ');
    const watching = hall.watching.length === 0 ? '' : ` · watching: ${names(hall.watching)}`;
    return [`${hall.realm} · ${hall.game} ${hall.code} · here: ${names(hall.here)}${watching}`];
  },
};

/** The one line that counts the server's load diagnostics, where it holds any. */
function noticeLines(diagnostics: number): string[] {
  return diagnostics === 0 ? [] : [`${diagnostics} server notice${diagnostics === 1 ? '' : 's'}`];
}

/** One piece of what a session is shown: what its profile knows it by, a hash of what it holds, and its lines. */
interface Piece {
  key: string;
  hash: string;
  lines: string[];
}

const hash = (held: unknown) => createHash('sha256').update(JSON.stringify(held)).digest('hex').slice(0, 16);

/**
 * What a session is shown, piece by piece, in order: the count of diagnostics, then each block of its view — a block is
 * known by its kind, and by its place among the blocks of that kind. A kind with no layout here is laid out by its words
 * in `shared/words`, under `block/<kind>`.
 */
async function pieces({ session, viewer }: Pick<Joined, 'session' | 'viewer'>): Promise<Piece[]> {
  const counted = new Map<string, number>();
  const blocks: Piece[] = [];
  for (const block of session.view()?.blocks ?? []) {
    const nth = (counted.get(block.kind) ?? 0) + 1;
    counted.set(block.kind, nth);
    const lines = layouts[block.kind]?.(block, viewer.name) ?? (await say('block', block.kind, block, viewer).catch(() => [`(a ${block.kind} block, which this client cannot print)`]));
    blocks.push({ key: `${block.kind}#${nth}`, hash: hash(block), lines });
  }
  const diagnostics = session.welcome.diagnostics;
  return [...(diagnostics === 0 ? [] : [{ key: 'notice', hash: hash(diagnostics), lines: noticeLines(diagnostics) }]), ...blocks];
}

/**
 * The view, as the lines to print now: every block where it is asked for `whole`, and otherwise only the blocks that
 * differ from what this name's profile last printed. What it gives is then what the profile last printed.
 */
export async function viewLines(io: Io, joined: Joined, whole: boolean): Promise<string[]> {
  const shown = await pieces(joined);
  const profile = readProfile(io.home, joined.name);
  const kept = profile.servers[joined.url];
  const last = kept?.printed ?? {};
  const now = Object.fromEntries(shown.map((piece) => [piece.key, piece.hash]));
  if (kept !== undefined && JSON.stringify(now) !== JSON.stringify(last)) {
    writeProfile(io.home, joined.name, { ...profile, servers: { ...profile.servers, [joined.url]: { ...kept, printed: now } } });
  }
  return shown.filter((piece) => whole || last[piece.key] !== piece.hash).flatMap((piece) => piece.lines);
}

/** Every block of what a surface is shown now, as lines: for a surface that keeps no profile of what it printed. */
export async function wholeView(session: Session, viewer: Viewer): Promise<string[]> {
  return (await pieces({ session, viewer })).flatMap((piece) => piece.lines);
}

/** The command list, as the one line that ends a reply. */
export function commandsLine(commands: Commands | undefined): string {
  return `commands: ${list(commands?.commands ?? []) || '—'}`;
}

/** The lines of what a request caused, in order: for each event that has a line, the words of its effect — what the Game worded itself, as it worded it — and a door card in its own words. */
export async function eventLines(received: ServerMessage[], viewer: Viewer): Promise<string[]> {
  const lines: string[] = [];
  for (const message of received) {
    if (message.type === 'event') lines.push(...(message.words === undefined ? await say('effect', message.kind, message.data, viewer) : [message.words]));
    if (message.type === 'card') lines.push(...(await say('reply', 'card', message.card, viewer)));
  }
  return lines;
}

/** The words of each kind of refusal the server gives, from what it carries. */
const refusals: Record<string, (reason: Record<string, unknown>) => string> = {
  'no-such-command': () => 'that is not a command here',
  'not-built': () => 'this server cannot do that yet',
  'no-such-door': ({ word, nearest }) => `No Game or Room "${word}" here${nearest === undefined ? '.' : ` — did you mean ${nearest}?`}`,
  sealed: ({ game, code }) => `${game} is sealed: it did not load (${code})`,
  'already-here': () => 'You are in that Room already.',
  'not-now': ({ command }) => `You cannot ${command} now.`,
  'rule-broke': ({ action, message }) => `${action} did not happen: the Game's own rule for it broke (${message}).`,
  'effect-not-built': ({ effect }) => `this server cannot apply the effect ${effect} yet`,
};

/** Why the server refused, in words: the Game's own where it gave any; for an effect that failed, what that effect says; for a kind with no words here, its words in `shared/words`, under `refusal/<kind>`. */
export async function refusalWords(reason: ({ kind: string; words?: string | undefined } & Record<string, unknown>) | undefined, viewer: Viewer): Promise<string> {
  if (reason === undefined) return 'refused';
  if (reason.words !== undefined) return reason.words;
  if (reason.kind === 'effect') return (await say('effect', String(reason.effect), reason.data, viewer)).join(' ');
  return refusals[reason.kind]?.(reason) ?? (await say('refusal', reason.kind, reason, viewer).catch(() => [`refused: ${reason.kind}`])).join(' ');
}

/** What one reply says, besides the view and the commands. */
export interface Said {
  /** What the server sent before the first command: the events among it are the backlog. */
  missed: ServerMessage[];
  /** What it sent since: the events among it are what the commands caused, or what was waited for. */
  since: ServerMessage[];
  /** Why the reply ends without the view: a command was refused, or a wait ran out. */
  refusal?: string | undefined;
  /** The whole view, and not only what changed. */
  whole: boolean;
  /** The hidden commands too, each with why it would be refused. */
  hidden?: boolean;
}

/**
 * Prints one reply, in order: the backlog under its heading; a line for each event since; then the blocks of the
 * view, or in their place why it was refused; where they are asked for, the hidden commands; and the commands
 * possible now, which end the last line.
 */
export async function printReply(io: Io, joined: Joined, said: Said): Promise<void> {
  const backlog = await say('reply', 'backlog', { events: await eventLines(said.missed, joined.viewer) }, joined.viewer);
  const events = await eventLines(said.since, joined.viewer);
  const commands = commandsLine(joined.session.commands());
  const unlisted: { label: string; reason: string }[] = [];
  for (const { label, reason } of said.hidden === true ? (joined.session.commands()?.hidden ?? []) : []) unlisted.push({ label, reason: await refusalWords(reason, joined.viewer) });
  const hidden = await say('reply', 'hidden', { commands: unlisted }, joined.viewer);
  const ending = said.refusal === undefined ? [...(await viewLines(io, joined, said.whole)), ...hidden, commands] : [`${said.refusal} · ${commands}`];
  for (const line of [...backlog, ...events, ...ending]) io.out(line);
}

/** Prints wire messages as they are, one per line. */
export function printJson(io: Io, messages: ServerMessage[]): void {
  for (const message of messages) io.out(JSON.stringify(message), true);
}
