import type { ServerMessage } from '../../shared/wire';
import { join, missed } from '../join';
import { UsageError, parse, type Io } from '../io';
import { printJson, printReply } from '../print';
import { send } from '../send';

export const card = 'do [--as NAME] [-v] [--json] "<command>" …   send each command in order as NAME (a first use joins the hub), stop at the first refusal; print what happened, the blocks that changed (-v: all; --json: the wire messages) and the commands now';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, switches, rest } = parse(args, { options: ['--as', '--url'], switches: ['-v', '--json'] });
  if (rest.length === 0) throw new UsageError('threshold do [--as NAME] [-v] [--json] "<command>" ["<command>" …] — each command in quotes when it has a space');

  const joined = await join(io, options);
  try {
    const before = missed(joined.session);
    const since: ServerMessage[] = [];
    let refusal: string | undefined;
    for (const line of rest) {
      const sent = await send(io, joined, line);
      since.push(...sent.received);
      refusal = sent.refusal;
      if (refusal !== undefined) break;
    }

    if (switches.has('--json')) {
      printJson(io, [...before.filter((message) => message.type === 'event'), ...since]);
      if (refusal !== undefined && since.at(-1)?.type !== 'done') io.err(refusal);
    } else {
      await printReply(io, joined, { missed: before, since, refusal, whole: switches.has('-v') });
    }
    return refusal === undefined ? 0 : 1;
  } finally {
    joined.session.close();
  }
}
