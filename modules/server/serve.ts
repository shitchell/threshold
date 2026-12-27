import { catalogue } from './boot';
import { clocks, type ClockKind } from './clock';
import { configure } from './config';
import { Server } from './server';
import { openStore } from './store';
import { listen } from './transport';

export interface ServeOptions {
  /** The seed to repeat a run with. Without one, the server draws its own and says which. */
  seed?: number;
  clock?: ClockKind;
  dev?: boolean;
  host?: string;
  /** 0, or nothing, is any free port. */
  port?: number;
  /** What `threshold.config.ts` default-exports, when there is such a file. */
  written?: unknown;
  /** The ids of the Games of `games/` to load, where not all of them. */
  games?: string[] | undefined;
  /** The fixture Games to load as well, each by its id under `tests/fixtures/games/` or by the path of its folder. */
  fixtures?: string[] | undefined;
}

/** A server that is listening, and what it was started with. */
export interface Serving {
  server: Server;
  url: string;
  seed: number;
  clock: ClockKind;
  store: string;
  /** How many Games the server holds, loaded or refused, and how many of them are refused. */
  games: number;
  refused: number;
  close(): Promise<void>;
}

/** Starts a server — its settings, its Games through the loader, its store — and listens for WebSocket connections. */
export async function serve(options: ServeOptions): Promise<Serving> {
  const config = configure(options.written);
  const seed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
  const clock = options.clock ?? 'real';
  const loaded = await catalogue({ games: options.games, fixtures: options.fixtures }, config);
  const server = new Server({ seed, clock: clocks[clock](), config, dev: options.dev ?? false, catalogue: loaded, store: await openStore(config.store) });
  const listening = await listen(server, { host: options.host ?? '127.0.0.1', port: options.port ?? 0 });
  const refused = loaded.games.filter((game) => !game.accepted).length;
  return { server, url: listening.url, seed, clock, store: config.store, games: loaded.games.length, refused, close: listening.close };
}
