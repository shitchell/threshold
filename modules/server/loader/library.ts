import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Diagnostic } from '../diagnostics';
import { readItems, type Definition } from '../items/definition';
import { readShared, type Shared } from '../items/shared';

/** What the loader resolves a Game's names against: the library's items, its materials, pieces, stock cues and conditions, and the sounds found by folder. */
export interface Library {
  readonly items: ReadonlyMap<string, Definition>;
  readonly shared: Shared;
  /** The sounds that a folder holds (`v0:D45`), each by the name of its cue's folder. */
  readonly sounds: ReadonlySet<string>;
}

const SOUND = /\.(ogg|mp3|wav|flac|m4a)$/;

/** The folders of a `cues` folder that hold a sound file — in the folder itself, or in a flavor folder of it — by name. A folder that is not there holds none. */
export function soundsIn(cues: string): string[] {
  if (!existsSync(cues)) return [];
  const holds = (folder: string, flavors: boolean): boolean =>
    readdirSync(folder, { withFileTypes: true }).some((entry) => (entry.isDirectory() ? flavors && holds(join(folder, entry.name), false) : SOUND.test(entry.name)));
  return readdirSync(cues, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() && holds(join(cues, entry.name), true) ? [entry.name] : []));
}

/** A library folder as the loader reads it, and what reading it has to report. */
export function readLibrary(folder: string): { library: Library; diagnostics: Diagnostic[] } {
  const items = readItems(folder);
  const shared = readShared(folder);
  return { library: { items: items.definitions, shared: shared.shared, sounds: new Set(soundsIn(join(folder, 'cues'))) }, diagnostics: [...items.diagnostics, ...shared.diagnostics] };
}
