import { join } from '../join';
import { UsageError, parse, type Io } from '../io';
import { match } from '../match';
import { commandsLine, refusalWords, viewLines } from '../print';

export const card = 'do [--as NAME] "<command>"    send one command as NAME (the first use of a name joins the hub); print the view and the commands now';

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
    const { done } = await session.request((seq) => ({ type: 'act', seq, ...chosen }));
    if (!done.accepted) {
      io.out(`${refusalWords(done.reason)} · ${commandsLine(session.commands())}`);
      return 1;
    }
    for (const printed of viewLines(session.view(), session.welcome.traveler?.name)) io.out(printed);
    io.out(commandsLine(session.commands()));
    return 0;
  } finally {
    session.close();
  }
}
