import { arrive, missed } from '../join';
import { UsageError, parse, type Io } from '../io';
import { printJson, printReply } from '../print';

export const card = 'look [--as NAME] [--json]     print the whole view and the commands now, changing nothing';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, switches, rest } = parse(args, { options: ['--as', '--url'], switches: ['--json'] });
  if (rest.length > 0) throw new UsageError('threshold look [--as NAME] [--json]');

  const joined = await arrive(io, options);
  try {
    const before = missed(joined.session);
    if (switches.has('--json')) printJson(io, before);
    else await printReply(io, joined, { missed: before, since: [], whole: true });
    return 0;
  } finally {
    joined.session.close();
  }
}
