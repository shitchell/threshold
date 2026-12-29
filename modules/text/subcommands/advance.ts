import { parse as quantity } from '../../shared/units';
import { tell } from '../dev';
import { logSession } from '../files';
import { UsageError, parse, type Io } from '../io';

export const card = 'advance <duration>            move the clock of a server started with --clock manual on by 20s, 5min, 1h …, running every timer that falls due';

export default async function (args: string[], io: Io): Promise<number> {
  const { options, rest } = parse(args, { options: ['--url'] });
  const [written, more] = rest;
  const by = written === undefined ? undefined : quantity(written);
  if (by?.dimension !== 'time' || more !== undefined) throw new UsageError('threshold advance <duration> — a number with its unit, as 20s, 5min or 1h');
  const code = await tell(io, options['--url'], { ask: 'advance', ms: Math.round(by.value * 1000) });
  if (code === 0) logSession(io.home, `advance ${written}`);
  return code;
}
