import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, catalogue, configure, manualClock, memory, openStore, settings } from '../../server';
import { fixtureFolders } from '../../server/boot';
import { gameFolders } from '../../server/loader';
import type { Socket } from '../../shared/client';
import { call } from '../call';
import { ask } from '../dev';
import { readProfile, readStarted, writeProfile } from '../files';
import type { Io } from '../io';
import { ready } from '../ready';
import { open } from '../socket';
import { surfaces } from './held';
import type { Scenario } from './parse';
import type { Driver, Reply } from './play';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const threshold = join(root, 'bin/threshold');

/** The server of a scenario did not start. Its message is what `threshold up` said. */
export class NotStarted extends Error {}

/**
 * The Games a scenario's server loads. Each name of its `games` header is an id of `games/`, or else a fixture Game: an
 * id of `tests/fixtures/games/`, or the path of a folder. With no such header, all of `games/` and no fixture.
 */
function named(scenario: Scenario): { games?: string[]; fixtures: string[] } {
  if (scenario.games === undefined) return { fixtures: [] };
  const own = gameFolders(join(root, 'games')).map((folder) => basename(folder));
  return { games: scenario.games.filter((id) => own.includes(id)), fixtures: scenario.games.filter((id) => !own.includes(id)) };
}

/** The settings a scenario sets, each as the kind of value it is declared with: a switch, a count, or a text. */
export function written(scenario: Scenario): Record<string, string | boolean | number> {
  const declared: Record<string, { default: string | boolean | number }> = settings;
  return Object.fromEntries(
    Object.entries(scenario.set).map(([name, value]) => {
      const kind = Object.hasOwn(declared, name) ? typeof declared[name]?.default : 'string';
      if (kind === 'boolean' && (value === 'true' || value === 'false')) return [name, value === 'true'];
      if (kind === 'number' && value.trim() !== '' && !Number.isNaN(Number(value))) return [name, Number(value)];
      return [name, value];
    }),
  );
}

let servers = 0;

/**
 * The server and the text client in this process, joined by the in-memory transport, under the manual clock and
 * `THRESH_STRICT=1`. Every call of the client is the one-shot call `bin/threshold` makes: connect, send, read, disconnect.
 */
/**
 * Writes into the profile of each name the file plays what its surface asks for: the units the file gives that name,
 * and none where it gives none, whatever the profile of that name held in this home. The text client says it in its
 * `hello`, and words its lines so.
 */
function asksFor(scenario: Scenario, home: string): void {
  const plays = scenario.steps.flatMap((step) => (step.kind === 'command' && step.surface !== 'stage' ? [step.name] : []));
  for (const name of new Set([...Object.keys(scenario.units), ...plays])) {
    const { units: held, ...kept } = readProfile(home, name);
    const units = scenario.units[name];
    if (units !== held) writeProfile(home, name, { ...kept, ...(units === undefined ? {} : { units }) });
  }
}

export async function inOneProcess(scenario: Scenario): Promise<Driver> {
  process.env.THRESH_STRICT = '1';
  const config = configure({ settings: written(scenario) });
  const loaded = await catalogue(named(scenario), config);
  const store = await openStore(config.store);
  const home = mkdtempSync(join(tmpdir(), 'threshold-run-'));
  asksFor(scenario, home);
  let connect: () => Socket;
  let url = '';
  const start = () => {
    connect = memory(new Server({ seed: scenario.seed, clock: manualClock(), config, dev: true, catalogue: loaded, store }));
    url = `memory:run-${++servers}`;
  };
  start();
  const io = (out: (line: string) => void, err: (line: string) => void): Io => ({ out, err, home, url, open: async () => connect() });
  const held = surfaces({ home, url: () => url, open: async () => connect() });

  return {
    held: (which, line) => held.send(which, line),
    client: async (name = '', ...args) => {
      const [out, err]: [string[], string[]] = [[], []];
      const code = await call(name, args, io((text) => void out.push(...text.split('\n')), (text) => void err.push(...text.split('\n'))));
      return { code, lines: [...out, ...err] };
    },
    ask: (question) => ask(io(() => {}, () => {}), undefined, question),
    restart: async () => {
      held.close();
      start();
      return [ready({ seed: scenario.seed, clock: 'manual', store: config.store, games: loaded.games.length, refused: loaded.games.filter((game) => !game.accepted).length })];
    },
    end: async () => {
      held.close();
      rmSync(home, { recursive: true, force: true });
    },
  };
}

/** One call of the text client as a process of its own, from `home`, in the folder `cwd`: out first, then err — each line as it was sent (`THRESH_SENT=1`), for the play to judge. */
function oneCall(home: string, cwd: string, args: string[]): Promise<Reply> {
  return new Promise((resolve) => {
    const { THRESHOLD_URL: _named, ...env } = process.env;
    const child = spawn(threshold, args, { cwd, env: { ...env, THRESHOLD_HOME: home, THRESH_STRICT: '1', THRESH_SENT: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let [out, err] = ['', ''];
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => (out += chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => (err += chunk));
    child.on('error', (error) => resolve({ code: null, lines: [`bin/threshold did not start: ${error.message}`] }));
    child.on('close', (code) => {
      const printed = `${out}${err}`.replace(/\n$/, '');
      resolve({ code, lines: printed === '' ? [] : printed.split('\n') });
    });
  });
}

/**
 * Real processes over a real socket: a server that `threshold up` starts for `home` — in place of the one that is up
 * there, if one is — with the scenario's seed, its Games and the manual clock, and a `threshold` process for each call.
 * The server reads its settings from a `threshold.config.ts` this writes under the home, and from no other. `keep`
 * leaves the server up when the play is over.
 */
export async function throughProcesses(scenario: Scenario, home: string, keep: boolean): Promise<Driver & { url(): string }> {
  const folder = join(home, 'runs', 'config');
  mkdirSync(folder, { recursive: true });
  asksFor(scenario, home);
  writeFileSync(join(folder, 'threshold.config.ts'), `export default { settings: ${JSON.stringify(written(scenario))} };\n`);

  const { games, fixtures } = named(scenario);
  const fixed = fixtureFolders(fixtures, process.cwd()).map((each) => (dirname(each) === join(root, 'tests/fixtures/games') ? basename(each) : each));
  const up = ['up', '--seed', String(scenario.seed), '--clock', 'manual', ...(games === undefined ? [] : ['--games', games.join(',')]), ...(fixed.length === 0 ? [] : ['--fixtures', fixed.join(',')])];
  let url = '';
  const start = async (): Promise<string[]> => {
    const reply = await oneCall(home, folder, up);
    const [, at, startedWith] = /^up (\S+) · pid \d+ · (.*)$/.exec(reply.lines[0] ?? '') ?? [];
    if (reply.code !== 0 || at === undefined || startedWith === undefined) throw new NotStarted(reply.lines.join(' ') || 'threshold up said nothing');
    url = at;
    return [startedWith];
  };
  const stop = async () => {
    if (readStarted(home) !== undefined) await oneCall(home, folder, ['down']);
  };
  await stop();
  await start();
  const held = surfaces({ home, url: () => url, open: () => open(url) });

  return {
    url: () => url,
    held: (which, line) => held.send(which, line),
    client: (...args) => oneCall(home, folder, args),
    ask: (question) => ask({ out: () => {}, err: () => {}, home, url, open }, url, question),
    restart: async () => {
      held.close();
      await stop();
      return start();
    },
    end: async () => {
      held.close();
      if (!keep) await stop();
    },
  };
}
