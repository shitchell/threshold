import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfigError } from './config';
import { diagnosticList, type DiagnosticList } from './diagnostics';
import { readItems, type Definition } from './items';
import { declared as itemSettings } from './items/settings';
import { readShared, type Shared } from './items/shared';
import { gameFolder, gameFolders, loadAll, stopsBoot, type Loaded, type LoaderSettings } from './loader';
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
  /** The library's item definitions, by id. */
  items: Map<string, Definition>;
  /** The library's materials, pieces and stock cues, by name. */
  shared: Shared;
}

/**
 * Which Games a server is started with: `games` narrows `games/` to the ids it names, and `fixtures` adds test Games,
 * each by its id under `tests/fixtures/games/` or by the path of its folder.
 */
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

/**
 * The folder of each fixture Game a start names, as `threshold check` reads a Game's name: an id of
 * `tests/fixtures/games/`, or the path of its folder from `cwd`. One that leads to no game file stops the start.
 */
export function fixtureFolders(named: string[], cwd: string): string[] {
  return named.map((name) => {
    const found = gameFolder(name, join(root, 'tests/fixtures/games'), cwd);
    if ('folder' in found) return found.folder;
    throw new ConfigError(`--fixtures names ${JSON.stringify(name)}: ${found.refused}`);
  });
}

/**
 * The folders a start names, each once however often it is named. Two folders of one name stop the start: a Game's id
 * is its folder's name, and a server has one Game of each id.
 */
export function once(named: string[]): string[] {
  const folders = [...new Set(named)];
  for (const [at, folder] of folders.entries()) {
    const other = folders.slice(0, at).find((each) => basename(each) === basename(folder));
    if (other === undefined) continue;
    const both = `${relative(root, other)} and ${relative(root, folder)}`;
    throw new ConfigError(`two Games are named ${basename(folder)}: ${both} · a server has one Game of each id, and a Game's id is its folder's name: with --games, name the Games of games/ to serve, and leave that one out`);
  }
  return folders;
}

/** Loads the Games a server is started with, each accepted or refused by itself, finds the spines of each, and reads the items of the library folder the setting `library` names. */
export async function catalogue(which: Which, settings: LoaderSettings & { library?: string }): Promise<Catalogue> {
  const diagnostics = diagnosticList();
  const named = once([...folders('games', which.games, '--games'), ...fixtureFolders(which.fixtures ?? [], process.cwd())]);
  const games = await loadAll(named, settings, diagnostics);
  const library = resolve(root, settings.library ?? itemSettings.library.default);
  const items = readItems(library);
  const shared = readShared(library);
  diagnostics.add(...items.diagnostics, ...shared.diagnostics);
  if (stopsBoot(games, settings)) {
    const refused = games.filter((game) => !game.accepted).map((game) => game.id);
    throw new ConfigError(`refusedGameStopsBoot is on, and ${refused.join(', ')} did not load: threshold check says why`);
  }
  const hosts = new Map<string, Host>();
  for (const game of games) {
    const hosted = game.accepted ? await host(game) : undefined;
    if (hosted !== undefined) hosts.set(game.id, hosted);
  }
  return { games, hosts, diagnostics, items: items.definitions, shared: shared.shared };
}
