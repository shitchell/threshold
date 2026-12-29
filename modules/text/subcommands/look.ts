import { arrive, missed } from '../join';
import { UsageError, parse, type Io } from '../io';
import { printJson, printReply } from '../print';

export const card = 'look [--as NAME] [--all] [--json]  print the whole view and the commands now, changing nothing (--all: the hidden ones too, with why)';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, switches, rest } = parse(args, { options: ['--as', '--url'], switches: ['--all', '--json'] });
  if (rest.length > 0) throw new UsageError('threshold look [--as NAME] [--all] [--json]');

  const joined = await arrive(io, options);
  try {
    const before = missed(joined.session);
    if (switches.has('--json')) printJson(io, before);
    else await printReply(io, joined, { missed: before, since: [], whole: true, hidden: switches.has('--all') });
    return 0;
  } finally {
    joined.session.close();
  }
}
