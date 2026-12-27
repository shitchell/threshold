import type { ClientMessage } from '../../shared/wire';
import { join } from '../join';
import { UsageError, parse, type Io } from '../io';
import { match, type Chosen } from '../match';
import { commandsLine, eventLines, refusalWords, replyLines, viewerOf } from '../print';

export const card = 'do [--as NAME] "<command>"    send one command as NAME (the first use of a name joins the hub); print what it changed, the view and the commands now';

/** The stock commands that are a message of their own on the wire. Every other command is an `act`. Who enters asks to play, or with the word `watch` to watch. */
const messages: Record<string, (seq: number, chosen: Chosen) => ClientMessage> = {
  enter: (seq, { target = '', choice }) => ({ type: 'enter', seq, to: target, as: choice === 'watch' ? 'watch' : 'play' }),
  leave: (seq) => ({ type: 'leave', seq }),
};

export default async function (args: string[], io: Io): Promise<number> {
  const { options, rest } = parse(args, { options: ['--as', '--url'] });
  const [line, more] = rest;
  if (line === undefined || more !== undefined) throw new UsageError('threshold do [--as NAME] "<command>" — one command, in quotes when it has a space');

  const session = await join(io, options);
  try {
    const chosen = match(line, session.commands()?.commands ?? []);
    if ('refused' in chosen) {
      io.out(`${chosen.refused} · ${commandsLine(session.commands())}`);
      return 1;
    }
    const { done, received } = await session.request((seq) => messages[chosen.name]?.(seq, chosen) ?? { type: 'act', seq, ...chosen });
    if (!done.accepted) {
      io.out(`${await refusalWords(done.reason, viewerOf(session))} · ${commandsLine(session.commands())}`);
      return 1;
    }
    for (const printed of [...(await eventLines(received, viewerOf(session))), ...replyLines(session)]) io.out(printed);
    return 0;
  } finally {
    session.close();
  }
}
