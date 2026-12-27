import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Server, configure, manualClock, memory } from '../../modules/server';
import { call, type Io } from '../../modules/text';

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
 */
export function world(options: { seed?: number; settings?: Record<string, unknown>; home?: string; url?: string } = {}) {
  const clock = manualClock();
  const server = new Server({ seed: options.seed ?? 7, clock, config: configure({ settings: options.settings ?? {} }), dev: true });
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
