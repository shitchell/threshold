import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, catalogue, configure, manualClock, memory, type Host } from '../../modules/server';
import { fixtureFolders, once } from '../../modules/server/boot';
import { diagnosticList } from '../../modules/server/diagnostics';
import { defaults, diagnose, gameFolders, type Loaded } from '../../modules/server/loader';
import memoryStore from '../../modules/server/store/memory';
import { call, type Io } from '../../modules/text';

const root = fileURLToPath(new URL('../..', import.meta.url));

/** Every Game the worlds of one test file can serve, by its folder: as the loader left it, and its spines where each has a server half. */
const held = new Map<string, { game: Loaded; host: Host | undefined }>();

/** Loads the Game of each folder that is not held yet, through what a server loads its Games with. */
async function hold(folders: string[]): Promise<void> {
  for (const folder of folders.filter((each) => !held.has(each))) {
    const { games, hosts } = await catalogue({ games: [], fixtures: [folder] }, defaults);
    for (const game of games) held.set(folder, { game, host: hosts.get(game.id) });
  }
}

/** Every Game of `games/` and every fixture Game of `tests/fixtures/games/`, loaded once: a world serves those it asks for. */
const own = gameFolders(join(root, 'games'));
await hold([...own, ...gameFolders(join(root, 'tests/fixtures/games'))]);

/**
 * Loads fixture Games for the worlds of this test file, each named as `threshold up --fixtures` names it: an id of
 * `tests/fixtures/games/`, or the path of a folder that holds a game file. It gives the names back, to be written as
 * `world({ fixtures: await loaded(…) })`: a world is made without a wait, and loading a Game takes one.
 */
export async function loaded(...named: string[]): Promise<string[]> {
  await hold(fixtureFolders(named, process.cwd()));
  return named;
}

/** What one call of the text client gave: its exit code, and every line it printed. */
export interface Reply {
  code: number;
  lines: string[];
}

/** A fresh folder to be a `THRESHOLD_HOME`. */
export function freshHome(): string {
  return mkdtempSync(join(tmpdir(), 'threshold-'));
}

let worlds = 0;

/**
 * The real server in this process, and the real text client joined to it through the in-memory transport:
 * `threshold('do', '--as', 'ada', 'look')` is what `bin/threshold do --as ada look` runs, without a socket.
 * Each world is a server at an address of its own, as two real servers are; `url` puts one where another was.
 * It serves all of `games/`, or those of them `games` names, and the fixture Games `fixtures` names — each by its id
 * or by the path of its folder, as `threshold up --fixtures` reads them. A Game of a folder other than those two is
 * loaded first, with `loaded`; a name that leads to no game file, and a Game that is not loaded, make no world.
 * `spines` gives each Game's spines as this world has them: the real ones, with what a test adds to them — a clock
 * of its own.
 */
export function world(options: { seed?: number; settings?: Record<string, unknown>; home?: string; url?: string; games?: string[]; fixtures?: string[]; spines?: (host: Host) => Host } = {}) {
  const clock = manualClock();
  const folders = once([...own.filter((folder) => options.games?.includes(basename(folder)) ?? true), ...fixtureFolders(options.fixtures ?? [], process.cwd())]);
  const served = folders.map((folder) => {
    const game = held.get(folder);
    if (game !== undefined) return game;
    throw new Error(`${relative(root, folder)} is not loaded: write world({ fixtures: await loaded(…) })`);
  });
  const games = served.map(({ game }) => game);
  const diagnostics = diagnosticList();
  diagnostics.add(...games.flatMap(diagnose));
  const server = new Server({
    seed: options.seed ?? 7,
    clock,
    config: configure({ settings: options.settings ?? {} }),
    dev: true,
    catalogue: { games, hosts: new Map(served.flatMap(({ game, host }) => (host === undefined ? [] : [[game.id, options.spines?.(host) ?? host]]))), diagnostics },
    store: memoryStore(),
  });
  const connect = memory(server);
  const home = options.home ?? freshHome();
  const url = options.url ?? `memory:${++worlds}`;

  /** The text client of one home, joined to this server. */
  const clientOf =
    (ofHome: string) =>
    async (...args: string[]): Promise<Reply> => {
      const lines: string[] = [];
      const print = (text: string) => void lines.push(...text.split('\n'));
      const io: Io = { out: print, err: print, home: ofHome, url, open: async () => connect() };
      const [name = '', ...rest] = args;
      return { code: await call(name, rest, io), lines };
    };

  return { home, url, clock, server, connect, threshold: clientOf(home), clientOf };
}

/** The line of a reply that is the hall block: the one that says who is here. */
export function hall(reply: Reply): string {
  return reply.lines.find((line) => line.includes('here:')) ?? '';
}
