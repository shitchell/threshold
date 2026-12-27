import { join } from '../join';
import { UsageError, parse, type Io } from '../io';
import { replyLines } from '../print';

export const card = 'look [--as NAME]              print the whole view and the commands now, changing nothing';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, rest } = parse(args, { options: ['--as', '--url'] });
  if (rest.length > 0) throw new UsageError('threshold look [--as NAME]');

  const session = await join(io, options);
  try {
    for (const printed of replyLines(session)) io.out(printed);
    return 0;
  } finally {
    session.close();
  }
}
