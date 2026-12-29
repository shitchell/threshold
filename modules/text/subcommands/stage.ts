import { connect } from '../../shared/client';
import { follow } from '../follow';
import { UsageError, parse, seconds, type Io } from '../io';
import { serverUrl } from '../join';
import { refusalWords } from '../print';

export const card = 'stage <code> [--timeout 30s]  show the public view of the Room with this join code, then what the whole Room is told as it happens. A stage is no traveler and cannot act. It holds until the timeout, or with none until it is stopped';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, rest } = parse(args, { options: ['--url', '--timeout'] });
  const [code, ...more] = rest;
  if (code === undefined || more.length > 0) throw new UsageError('threshold stage <code> [--timeout 30s] — the join code of a live Room, as threshold look prints it');
  const timeout = options['--timeout'] === undefined ? undefined : seconds('--timeout', options['--timeout']);
  const viewer = { units: 'metric' as const };

  const session = await connect(await io.open(serverUrl(io, options)), { surface: { kind: 'stage' } });
  try {
    const { done } = await session.request((seq) => ({ type: 'enter', seq, to: code, as: 'watch' }));
    if (!done.accepted) {
      io.err(await refusalWords(done.reason, viewer));
      return 1;
    }
    await follow(io, session, viewer, timeout);
    return 0;
  } finally {
    session.close();
  }
}
