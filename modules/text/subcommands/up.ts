import { spawn } from 'node:child_process';
import { mkdirSync, openSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameFolders } from '../../server/loader';
import { forgetStarted, readStarted, startSession, writeStarted } from '../files';
import { UsageError, count, parse, type Io } from '../io';
import { running } from '../process';

export const card = 'up [--seed N] [--clock manual] [--games a,b] [--fixtures a,b]   start a server for this home in the background, on a free port, with all of games/ or the Games named, and test fixtures (each an id or a folder\'s path); print its address';

const threshold = fileURLToPath(new URL('../../../bin/threshold', import.meta.url));
const games = fileURLToPath(new URL('../../../games', import.meta.url));

export default async function (args: string[], io: Io): Promise<number> {
  const { options, rest } = parse(args, { options: ['--seed', '--clock', '--games', '--fixtures'] });
  if (rest.length > 0) throw new UsageError(`threshold ${card.split('   ')[0]}`);
  if (options['--seed'] !== undefined) count('--seed', options['--seed']);

  const up = readStarted(io.home);
  if (up !== undefined && (await running(up))) {
    throw new UsageError(`a server is already up for this home: ${up.url} · pid ${up.pid}. Stop it with threshold down, or use another THRESHOLD_HOME.`);
  }
  forgetStarted(io.home);
  mkdirSync(io.home, { recursive: true });

  const logFile = join(io.home, 'server.log');
  const before = readLog(logFile).length;
  const passed = Object.entries(options).flatMap(([option, value]) => [option, value]);
  const server = spawn(threshold, ['serve', '--dev', ...passed], {
    detached: true,
    stdio: ['ignore', 'pipe', openSync(logFile, 'a')],
    env: { ...process.env, THRESHOLD_HOME: io.home },
  });

  const says = server.stdout;
  if (says === null) throw new Error('the server was started with no pipe to say it is ready on');
  const said = await new Promise<string | undefined>((ready) => {
    let heard = '';
    says.setEncoding('utf8').on('data', (chunk: string) => {
      heard += chunk;
      if (heard.includes('\n')) ready(heard.slice(0, heard.indexOf('\n')));
    });
    server.once('exit', () => ready(undefined));
    server.once('error', () => ready(undefined));
  });
  const started = /^serving (\S+) · pid (\d+) · (.*)$/.exec(said ?? '');
  if (started === null) {
    io.err(`the server did not start: ${readLog(logFile).slice(before).trim() || said || 'it said nothing'}`);
    return 2;
  }

  const [, url = '', pid = '', startedWith = ''] = started;
  writeStarted(io.home, { url, pid: Number(pid) });
  const [, seed = '', clock = ''] = /^seed (\d+) · clock (\w+)/.exec(startedWith) ?? [];
  startSession(io.home, [`clock ${clock}`, `seed ${seed}`, ...loads(options)]);
  says.destroy();
  server.unref();
  io.out(`up ${url} · pid ${pid} · ${startedWith}`);
  return 0;
}

/**
 * The `games` line of a scenario file that names what this server loads, where the call named any of it: the Games of
 * `games/` it was given, or all of them, and then its fixtures. A server started with every Game and no fixture needs none.
 */
function loads(options: { '--games'?: string; '--fixtures'?: string }): string[] {
  if (options['--games'] === undefined && options['--fixtures'] === undefined) return [];
  const own = options['--games']?.split(',') ?? gameFolders(games).map((folder) => basename(folder));
  const named = [...own, ...(options['--fixtures']?.split(',') ?? [])].filter((id) => id !== '');
  return named.length === 0 ? [] : [`games ${named.join(' ')}`];
}

function readLog(file: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}
