import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, catalogue, configure, manualClock, memory } from '../../modules/server';
import { diagnosticList } from '../../modules/server/diagnostics';
import { defaults, diagnose, gameFolders } from '../../modules/server/loader';
import memoryStore from '../../modules/server/store/memory';
import { call, type Io } from '../../modules/text';

/** Every fixture Game there is, and every Game of `games/`, loaded once: a world serves those it asks for. */
const fixtureIds = gameFolders(fileURLToPath(new URL('../fixtures/games', import.meta.url))).map((folder) => basename(folder));
const everything = await catalogue({ fixtures: fixtureIds }, defaults);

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
 * It serves all of `games/`, or those of them `games` names, and the fixture Games `fixtures` names.
 */
export function world(options: { seed?: number; settings?: Record<string, unknown>; home?: string; url?: string; games?: string[]; fixtures?: string[] } = {}) {
  const clock = manualClock();
  const games = everything.games.filter((game) => (fixtureIds.includes(game.id) ? options.fixtures?.includes(game.id) : (options.games?.includes(game.id) ?? true)));
  const diagnostics = diagnosticList();
  diagnostics.add(...games.flatMap(diagnose));
  const server = new Server({
    seed: options.seed ?? 7,
    clock,
    config: configure({ settings: options.settings ?? {} }),
    dev: true,
    catalogue: { games, hosts: everything.hosts, diagnostics },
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
