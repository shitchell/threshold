import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Server, configure, host, manualClock, memory, type Host } from '../../modules/server';
import { diagnosticList } from '../../modules/server/diagnostics';
import { defaults, diagnose, loadAll, readLibrary } from '../../modules/server/loader';
import memoryStore from '../../modules/server/store/memory';
import { call, type Io } from '../../modules/text';

/**
 * Break, M1-10: the second Check line with a Game whose `state` holds what cannot be copied. A Room takes its state
 * as a copy of the Game's, so that two Rooms never share it. `threshold check` says ACCEPTED of both Games under
 * `tests/break/M1-10/`, with the compiler looking: one keeps a function in its state, the other a symbol.
 *
 * What a traveler who enters such a Game is owed is an answer — the Room, or a refusal in one line — whichever way
 * that comes about: the loader refusing the Game, the Room refusing to open, or a copy that can be made.
 */

const root = fileURLToPath(new URL('../..', import.meta.url));

interface Reply {
  code: number;
  lines: string[];
}

/** What stands for a reply where the text client's call did not end. */
const silence: Reply = { code: -1, lines: ['no answer in 5 s'] };

/** The real server in this process with the real hub and one Game of `tests/break/M1-10/`, and the real text client joined to it. */
async function world(fixture: string) {
  const diagnostics = diagnosticList();
  const games = await loadAll([join(root, 'games/hub'), join(root, 'tests/break/M1-10', fixture)], defaults, diagnostics, readLibrary(join(root, 'library')).library);
  diagnostics.add(...games.flatMap(diagnose));
  const hosts = new Map<string, Host>();
  for (const game of games) {
    const hosted = game.accepted ? await host(game) : undefined;
    if (hosted !== undefined) hosts.set(game.id, hosted);
  }
  const server = new Server({ seed: 7, clock: manualClock(), config: configure({ settings: {} }), dev: true, catalogue: { games, hosts, diagnostics }, store: memoryStore() });
  const connect = memory(server);
  const home = process.env.THRESHOLD_HOME ?? '';

  /** One call of the text client, or `silence` where it has not ended after five seconds. */
  return async (...args: string[]): Promise<Reply> => {
    const lines: string[] = [];
    const print = (text: string) => void lines.push(...text.split('\n'));
    const io: Io = { out: print, err: print, home, url: `memory:${fixture}`, open: async () => connect() };
    const [name = '', ...rest] = args;
    const ended = call(name, rest, io).then((code) => ({ code, lines }));
    return Promise.race([ended, new Promise<Reply>((answer) => setTimeout(() => answer(silence), 5_000))]);
  };
}

describe('a Game whose state cannot be copied', () => {
  it.each(['state-with-a-function', 'state-with-a-symbol'])(
    '%s: a traveler who enters it is answered — the Room, or a refusal in one line',
    async (fixture) => {
      const threshold = await world(fixture);
      const hub = await threshold('look', '--as', 'ada');
      const reply = await threshold('do', '--as', 'ada', `enter ${fixture}`);
      expect(hub.code).toBe(0);
      expect(reply.lines.at(-1)).toContain('commands:');
      expect([0, 1]).toContain(reply.code);
    },
    60_000,
  );
});
