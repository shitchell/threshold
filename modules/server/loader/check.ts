import { existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameFolders, load } from './catalogue';
import { declared as itemSettings } from '../items/settings';
import { compile } from './compile';
import { door } from './door';
import type { Loaded } from './judge';
import { readLibrary } from './library';
import { nearest } from './nearest';
import { withSet } from './settings';
import { brief, listed, table } from './table';

/** What `threshold check` prints, and its exit code: 0 every Game accepted, or the fixtures listed · 1 a Game refused · 2 a misuse. */
export interface Checked {
  lines: string[];
  code: 0 | 1 | 2;
}

const root = fileURLToPath(new URL('../../..', import.meta.url));

/** The folder of the test Games: each folder of it that holds a game file is a fixture Game, and its name is the Game's id. */
export const fixtureGames = join(root, 'tests/fixtures/games');

const misuse = (what: string): Checked => ({ lines: [`usage: threshold check [game …] [--fixtures] [--carrying item,…] [--set name=value] · ${what}`], code: 2 });

/** A name may be a Game's id when it is one word: with a separator in it, or as `.` or `..`, it is a path and nothing else. */
const isId = (name: string): boolean => basename(name) === name && name !== '.' && name !== '..';

/**
 * The one reading of "a Game's name or its path": the folder that `name` names — by its id, a folder of `games`, or
 * by the path of its folder, read from `cwd`. A path is never looked for under `games`, and one word that is no id
 * there is a folder of `cwd`. Where neither holds a game file, what to say of it.
 */
export function gameFolder(name: string, games: string, cwd: string): { folder: string } | { refused: string } {
  const folder = (isId(name) ? [join(games, name), resolve(cwd, name)] : [resolve(cwd, name)]).find((each) => existsSync(join(each, 'game.ts')));
  if (folder !== undefined) return { folder };
  return { refused: isId(name) ? `no Game ${JSON.stringify(name)} · did you mean ${nearest(name, gameFolders(games).map((each) => basename(each)))}?` : `no game.ts in ${resolve(cwd, name)}` };
}

/** A Game that does not compile is refused before the loader's own steps, whatever they go on to say. */
function withErrors(loaded: Loaded, errors: string[]): Loaded {
  const reasons = errors.map((message) => ({ code: 'type-error', message, hint: 'the compiler holds a Game to the contract' }));
  return errors.length === 0 ? loaded : { ...loaded, accepted: false, code: 'type-error', reasons: [...reasons, ...loaded.reasons] };
}

/**
 * `threshold check [game …]`: the compiler, then the loader, with no server. A Game is named by its id (its folder
 * under `games/`) or by the path of its folder, read from `cwd`: a path is never looked for under `games/`, and one
 * word that is no id there is a folder of `cwd`. One Game gets its whole table; several, or none named and so all of
 * `games/`, get one line each and then the count. `--carrying` names items of the library: the door card of the one
 * Game then says what a use of each would mean there. `--fixtures` asks another question, which fixture Game holds
 * what: it lists every Game of `tests/fixtures/games/`, loaded the same way, one line each and then the count, and a
 * fixture that is refused is an answer to it like any other.
 */
export async function check(args: string[], cwd: string): Promise<Checked> {
  const [named, set, carrying]: [string[], string[], string[]] = [[], [], []];
  let fixtures = false;
  for (let at = 0; at < args.length; at++) {
    const arg = args[at] ?? '';
    if (arg === '--set') set.push(args[++at] ?? '');
    else if (arg === '--fixtures') fixtures = true;
    else if (arg === '--carrying') {
      const items = (args[++at] ?? '').split(',').filter((item) => item !== '');
      if (items.length === 0) return misuse('--carrying names no item · write --carrying apple,pistol');
      carrying.push(...items);
    }
    else if (arg.startsWith('-')) return misuse(`no option ${arg}`);
    else named.push(arg);
  }
  if (fixtures && named.length > 0) return misuse(`--fixtures lists every fixture Game and takes no name · to read of one, write threshold check --fixtures | grep '^${named[0]} '`);
  const settings = withSet(set);
  if ('refused' in settings) return misuse(settings.refused);

  const { library } = readLibrary(resolve(root, itemSettings.library.default));
  const unheld = carrying.find((item) => !library.items.has(item));
  if (unheld !== undefined) return misuse(`--carrying names ${JSON.stringify(unheld)}, and the library holds no such item · did you mean ${nearest(unheld, [...library.items.keys()])}?`);

  const folders: string[] = [];
  for (const name of named) {
    const found = gameFolder(name, join(root, 'games'), cwd);
    if ('refused' in found) return misuse(found.refused);
    folders.push(found.folder);
  }
  const checked = fixtures ? gameFolders(fixtureGames) : named.length === 0 ? gameFolders(join(root, 'games')) : folders;

  const errors = compile(checked.map((folder) => join(folder, 'game.ts')), join(root, 'games/tsconfig.json'));
  const loaded: Loaded[] = [];
  for (const folder of checked) {
    const game = await load(folder, settings, library);
    loaded.push(withErrors(game.door === undefined ? game : { ...game, door: door(game, library, carrying) }, errors.get(join(folder, 'game.ts')) ?? []));
  }

  const refused = loaded.filter((each) => !each.accepted).length;
  if (fixtures) return { lines: [...loaded.map(listed), `${loaded.length} fixture Games · ${refused} refused`], code: 0 };
  const lines = loaded.length === 1 && loaded[0] !== undefined ? table(loaded[0]) : [...loaded.map(brief), `${loaded.length - refused} accepted · ${refused} refused`];
  return { lines, code: refused === 0 ? 0 : 1 };
}
