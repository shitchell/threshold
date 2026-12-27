import { clocks, type ClockKind } from './clock';
import { configure } from './config';
import { Server } from './server';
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
}

/** A server that is listening, and what it was started with. */
export interface Serving {
  server: Server;
  url: string;
  seed: number;
  clock: ClockKind;
  store: string;
  close(): Promise<void>;
}

/** Starts a server and listens for WebSocket connections. */
export async function serve(options: ServeOptions): Promise<Serving> {
  const config = configure(options.written);
  const seed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
  const clock = options.clock ?? 'real';
  const server = new Server({ seed, clock: clocks[clock](), config, dev: options.dev ?? false });
  const listening = await listen(server, { host: options.host ?? '127.0.0.1', port: options.port ?? 0 });
  return { server, url: listening.url, seed, clock, store: config.store, close: listening.close };
}
