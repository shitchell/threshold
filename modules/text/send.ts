import { match, type Act, type Command, type Match } from '../shared/commands';
import type { ClientMessage, ServerMessage } from '../shared/wire';
import { say } from '../shared/words';
import { logCommand } from './files';
import type { Io } from './io';
import type { Joined } from './join';
import { refusalWords } from './print';

/** The stock commands that are a message of their own on the wire. Every other command is an `act`. `door` asks for the door card of a Game or a Room. Who enters asks to play, or with the word `watch` to watch, and with `confirm` says yes to the warnings of the door card; `yes` and `no` answer the question that is open; `takeover` is what a companion is offered. */
const messages: Record<string, (seq: number, act: Act) => ClientMessage> = {
  door: (seq, { target = '' }) => ({ type: 'door', seq, to: target }),
  enter: (seq, { target = '', choice }) => ({ type: 'enter', seq, to: target, as: choice === 'watch' ? 'watch' : 'play', ...(choice === 'confirm' ? { confirm: true } : {}) }),
  leave: (seq) => ({ type: 'leave', seq }),
  yes: (seq) => ({ type: 'answer', seq, yes: true }),
  no: (seq) => ({ type: 'answer', seq, yes: false }),
  takeover: (seq) => ({ type: 'takeover', seq }),
};

/**
 * A typed line against the command list a surface was sent. A line that is one of the hidden commands is still sent:
 * why it is refused is the server's to say. One word of such a line is refused here, as it is in a listed command: a
 * word that names both a traveler and a thing, where the list says neither is meant — the reply says how to type
 * each. A word that names none of the targets a command lists is sent too, as it was typed — a marked one as the id
 * its mark names: what else is there, and why it cannot be reached, is the server's to say. So is a word that names
 * what a blow took out of a slot, as the id of that thing, where the rest of the line fits.
 */
export function matched(line: string, { commands, hidden = [], wordNamingBoth }: Pick<Extract<ServerMessage, { type: 'commands' }>, 'commands' | 'hidden' | 'wordNamingBoth'>): Match {
  const listed = match(line, commands, wordNamingBoth);
  if ('refusal' in listed && listed.refusal.kind === 'unknown' && listed.refusal.expected === 'command') {
    const unlisted = match(line, hidden, wordNamingBoth);
    if ('act' in unlisted || unlisted.refusal.kind === 'both') return unlisted;
  }
  if ('refusal' in listed && listed.refusal.kind === 'gone' && listed.refusal.act !== undefined) return { act: listed.refusal.act };
  if (!('refusal' in listed) || listed.refusal.kind !== 'unknown' || listed.refusal.expected !== 'target') return listed;
  const typed = match(
    line,
    commands.map((command): Command => ({ ...command, slots: command.slots.map(({ options, count, ...slot }) => (slot.slot === 'target' ? slot : { ...slot, ...(options && { options }), ...(count !== undefined && { count }) })) })),
    wordNamingBoth,
  );
  return 'act' in typed ? typed : listed;
}

/** How one typed line ended: what the server sent for it, up to its `done`, and why it was refused where it was. */
export interface Sent {
  received: ServerMessage[];
  /** The words of the refusal. A line that is no command now is refused here and never sent: then nothing was received. */
  refusal?: string;
}

/**
 * One typed line on a surface: it is matched against the commands the surface was sent, and what it matches is sent
 * and read to its `done`.
 */
export async function typed({ session, viewer }: Pick<Joined, 'session' | 'viewer'>, line: string): Promise<Sent> {
  const list = session.commands();
  const found: Match = list === undefined ? match(line, []) : matched(line, list);
  const sent: Sent = { received: [] };
  if ('refusal' in found) {
    sent.refusal = (await say('command', found.refusal.kind, found.refusal, viewer)).join(' ');
  } else {
    const { act } = found;
    const { done, received } = await session.request((seq) => messages[act.name]?.(seq, act) ?? { type: 'act', seq, ...act });
    sent.received = [...received, done];
    if (!done.accepted) sent.refusal = await refusalWords(done.reason, viewer);
  }
  return sent;
}

/** Sends one typed line as this traveler. Each line is one line of the session log, with how it ended. */
export async function send(io: Io, joined: Joined, line: string): Promise<Sent> {
  const sent = await typed(joined, line);
  logCommand(io.home, joined.name, line, sent.refusal === undefined);
  return sent;
}
