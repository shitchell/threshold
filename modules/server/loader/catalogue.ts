import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { DiagnosticList } from '../diagnostics';
import { builtSpines } from '../spines/answers';
import { diagnose, judge, type Loaded } from './judge';
import { soundsIn, type Library } from './library';
import type { LoaderSettings } from './settings';

/** The folders of a `games/` folder that hold a Game: each has a `game.ts`. A folder's name is its Game's id. */
export function gameFolders(games: string): string[] {
  return readdirSync(games, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(games, entry.name, 'game.ts')))
    .map((entry) => join(games, entry.name))
    .sort();
}

/** One Game's folder as the loader leaves it, its names resolved against `library` and the sounds of its own `cues/` folder. A file that cannot be imported is a refusal like any other. */
export async function load(folder: string, settings: LoaderSettings, library: Library): Promise<Loaded> {
  const id = basename(folder);
  const spines = await builtSpines();
  try {
    const file = (await import(pathToFileURL(join(folder, 'game.ts')).href)) as { default?: unknown };
    return judge(id, file.default, spines, settings, { ...library, sounds: new Set([...library.sounds, ...soundsIn(join(folder, 'cues'))]) });
  } catch (thrown) {
    const said = (thrown instanceof Error ? thrown.message : String(thrown)).split('\n')[0] ?? '';
    return { id, accepted: false, code: 'bad-shape', reasons: [{ code: 'bad-shape', message: `game.ts: it cannot be imported: ${said}`, hint: 'run it by itself to see where it stops' }], warnings: [] };
  }
}

/** Every Game of the folders, each loaded or refused by itself, and what each adds to the list of load diagnostics. */
export async function loadAll(folders: string[], settings: LoaderSettings, diagnostics: DiagnosticList, library: Library): Promise<Loaded[]> {
  const loaded: Loaded[] = [];
  for (const folder of folders) loaded.push(await load(folder, settings, library));
  diagnostics.add(...loaded.flatMap(diagnose));
  return loaded;
}

/** Whether what was loaded stops the server from starting: only where the Realm says a refused Game does. */
export function stopsBoot(loaded: Loaded[], settings: LoaderSettings): boolean {
  return settings.refusedGameStopsBoot && loaded.some((each) => !each.accepted);
}
