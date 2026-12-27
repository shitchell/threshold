import { resolve } from 'node:path';
import { ConfigError, readConfigFile, serve, type ClockKind, type Serving } from '../../server';
import { UsageError, count, parse, type Io } from '../io';

export const card = 'serve [--dev] [--seed N] [--clock manual] [--games a,b] [--fixtures a,b] [--host H] [--port N]   run a server here until it is stopped (reads ./threshold.config.ts)';

/** What each store means for whoever starts the server. */
const stores: Record<string, string> = { memory: 'a restart forgets everything' };

export default async function (args: string[], io: Io): Promise<number> {
  const { options, switches, rest } = parse(args, { options: ['--seed', '--clock', '--games', '--fixtures', '--host', '--port'], switches: ['--dev'] });
  if (rest.length > 0) throw new UsageError(`threshold ${card.split('   ')[0]}`);
  const clock = options['--clock'] ?? 'real';
  if (clock !== 'real' && clock !== 'manual') throw new UsageError(`--clock is real or manual, and got ${JSON.stringify(clock)}`);

  let serving: Serving;
  try {
    serving = await serve({
      seed: options['--seed'] === undefined ? undefined : count('--seed', options['--seed']),
      clock: clock satisfies ClockKind,
      dev: switches.has('--dev'),
      host: options['--host'],
      port: options['--port'] === undefined ? undefined : count('--port', options['--port']),
      written: await readConfigFile(resolve('threshold.config.ts')),
      games: options['--games']?.split(','),
      fixtures: options['--fixtures']?.split(','),
    });
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    io.err(error.message);
    return 2;
  }
  io.out(`serving ${serving.url} · pid ${process.pid} · seed ${serving.seed} · clock ${serving.clock} · store ${serving.store} (${stores[serving.store]}) · ${serving.games} games, ${serving.refused} refused`);

  await new Promise<void>((stopped) => {
    for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => stopped());
  });
  await serving.close();
  return 0;
}
