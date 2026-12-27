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

/**
 * The real server in this process, and the real text client joined to it through the in-memory transport:
 * `threshold('do', '--as', 'ada', 'look')` is what `bin/threshold do --as ada look` runs, without a socket.
 */
export function world(options: { seed?: number; settings?: Record<string, unknown>; home?: string } = {}) {
  const clock = manualClock();
  const server = new Server({ seed: options.seed ?? 7, clock, config: configure({ settings: options.settings ?? {} }), dev: true });
  const connect = memory(server);
  const home = options.home ?? freshHome();

  /** The text client of one home, joined to this server. */
  const clientOf =
    (ofHome: string) =>
    async (...args: string[]): Promise<Reply> => {
      const lines: string[] = [];
      const print = (text: string) => void lines.push(...text.split('\n'));
      const io: Io = { out: print, err: print, home: ofHome, url: 'memory:', open: async () => connect() };
      const [name = '', ...rest] = args;
      return { code: await call(name, rest, io), lines };
    };

  return { home, clock, server, connect, threshold: clientOf(home), clientOf };
}

/** The line of a reply that is the hall block: the one that says who is here. */
export function hall(reply: Reply): string {
  return reply.lines.find((line) => line.includes('here:')) ?? '';
}
