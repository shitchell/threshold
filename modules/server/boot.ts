import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfigError } from './config';
import { diagnosticList, type DiagnosticList } from './diagnostics';
import { gameFolders, loadAll, stopsBoot, type Loaded, type LoaderSettings } from './loader';
import { nearest } from './loader/nearest';
import { host, type Host } from './spines';

const root = fileURLToPath(new URL('../..', import.meta.url));

/** What a server serves: every Game it loaded or refused, and what loading them left to say. */
export interface Catalogue {
  /** Every Game, loaded or refused, each under the id that is its folder's name. */
  games: Loaded[];
  /** The spines of each loaded Game whose spines all have a server half, by the Game's id. */
  hosts: Map<string, Host>;
  diagnostics: DiagnosticList;
}

/** Which Games a server is started with: `games` narrows `games/` to the ids it names, and `fixtures` adds from `tests/fixtures/games/`. */
export interface Which {
  games?: string[] | undefined;
  fixtures?: string[] | undefined;
}

/** The folders of `within` that `names` name; all of them where there are no names. A name that is no folder there stops the start. */
function folders(within: string, names: string[] | undefined, option: string): string[] {
  const all = gameFolders(join(root, within));
  if (names === undefined) return all;
  return names.map((name) => {
    const folder = all.find((each) => basename(each) === name);
    if (folder !== undefined) return folder;
    throw new ConfigError(`${option} names ${JSON.stringify(name)}, and ${within}/ has no such Game · did you mean ${nearest(name, all.map((each) => basename(each)))}?`);
  });
}

/** Loads the Games a server is started with, each accepted or refused by itself, and finds the spines of each. */
export async function catalogue(which: Which, settings: LoaderSettings): Promise<Catalogue> {
  const diagnostics = diagnosticList();
  const games = await loadAll([...folders('games', which.games, '--games'), ...folders('tests/fixtures/games', which.fixtures ?? [], '--fixtures')], settings, diagnostics);
  if (stopsBoot(games, settings)) {
    const refused = games.filter((game) => !game.accepted).map((game) => game.id);
    throw new ConfigError(`refusedGameStopsBoot is on, and ${refused.join(', ')} did not load: threshold check says why`);
  }
  const hosts = new Map<string, Host>();
  for (const game of games) {
    const hosted = game.accepted ? await host(game) : undefined;
    if (hosted !== undefined) hosts.set(game.id, hosted);
  }
  return { games, hosts, diagnostics };
}
