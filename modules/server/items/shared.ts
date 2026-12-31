import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { Diagnostic } from '../diagnostics';

/** What a thing is made of: whether a blow breaks it, and the line a blow prints, with `{target}` for the thing's name. */
const material = z.looseObject({ breaks: z.boolean().default(false), line: z.string().min(1) });
/** A piece a spine lays: what it is made of where nothing else says. */
const piece = z.looseObject({ material: z.string().min(1).optional() });
/** A stock cue: its line in text, with `{who}`, `{target}` and `{item}` for names; one with none is silent there. */
const cue = z.looseObject({ text: z.string().optional() });

export type Material = z.infer<typeof material>;
export type Piece = z.infer<typeof piece>;
/** A carried condition: its name, what each tick of its clock confers on its holder, on the shared scale, and how many ticks it lasts — one that says none lasts until something ends it. */
const condition = z.looseObject({ name: z.string().min(1), confers: z.record(z.string(), z.number()).default({}), duration: z.number().int().positive().optional() });

export type Cue = z.infer<typeof cue>;
export type Condition = z.infer<typeof condition>;

/** The shared content of a library folder beside its items, each by the name of its folder: `materials/`, `pieces/`, `cues/`, `conditions/`. */
export interface Shared {
  readonly materials: ReadonlyMap<string, Material>;
  readonly pieces: ReadonlyMap<string, Piece>;
  readonly cues: ReadonlyMap<string, Cue>;
  readonly conditions: ReadonlyMap<string, Condition>;
}

/** The material a thing is of where nothing names one, and where the one named is not in the library. */
export const DEFAULT_MATERIAL = 'default';

/** One family of a library folder: `<family>/<id>/definition.json`, each read by the family's shape. One whose shape does not hold is not loaded, and says why. */
function family<Shape extends z.ZodType>(library: string, name: string, shape: Shape, diagnostics: Diagnostic[]): Map<string, z.infer<Shape>> {
  const folder = join(library, name);
  const read = new Map<string, z.infer<Shape>>();
  const ids = existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() && existsSync(join(folder, entry.name, 'definition.json')) ? [entry.name] : [])) : [];
  for (const id of ids.sort()) {
    const refused = (why: string) => diagnostics.push({ level: 'warning', code: 'library-refused', message: `${name}/${id} of the library is not loaded: ${why}`, hint: `see library/${name} for one that loads` });
    let written: unknown;
    try {
      written = JSON.parse(readFileSync(join(folder, id, 'definition.json'), 'utf8'));
    } catch (thrown) {
      refused(`its file is no JSON: ${thrown instanceof Error ? thrown.message : String(thrown)}`);
      continue;
    }
    const held = shape.safeParse(written);
    if (held.success) read.set(id, held.data);
    else refused(held.error.issues.map((issue) => `${issue.path.join('.') || 'the file'}: ${issue.message}`).join('; '));
  }
  return read;
}

/** The materials, pieces, stock cues and conditions of a library folder, and what reading them has to report. A folder that holds none has none. */
export function readShared(library: string): { shared: Shared; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  return { shared: { materials: family(library, 'materials', material, diagnostics), pieces: family(library, 'pieces', piece, diagnostics), cues: family(library, 'cues', cue, diagnostics), conditions: family(library, 'conditions', condition, diagnostics) }, diagnostics };
}
