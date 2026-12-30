import { follow } from '../follow';
import { UsageError, parse, seconds, type Io } from '../io';
import { arrive } from '../join';

export const card = 'watch [--as NAME] [--timeout 30s]   follow NAME as a companion surface of their session: the view, then what happens as it happens. It cannot act: takeover is its one command. It holds until the timeout, or with none until it is stopped';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, rest } = parse(args, { options: ['--as', '--url', '--timeout'] });
  if (rest.length > 0) throw new UsageError('threshold watch [--as NAME] [--timeout 30s]');
  const timeout = options['--timeout'] === undefined ? undefined : seconds('--timeout', options['--timeout']);

  const joined = await arrive(io, options, 'companion');
  try {
    await follow(io, joined.session, joined.viewer, timeout);
    return 0;
  } finally {
    joined.session.close();
  }
}
