import type { System } from '../units';
import { found } from './found';

/** Who the words are for. Words are made at the client's edge, so what depends on the reader is the viewer's. */
export type Viewer = { units: System; name?: string | undefined };

/** How one piece prints: its lines, from the piece's own data, for one viewer. */
export type Words<Data> = (data: Data, viewer: Viewer) => string[];

/** The words of one piece: the default export of `words/<family>/<name>.ts`. */
async function words(family: string, name: string): Promise<Words<unknown>> {
  const piece = await found(`${family}/${name}`, [family, name], () => import(`./${family}/${name}.ts`));
  if (typeof piece !== 'function') throw new Error(`${family}/${name} has a file whose default export is not its words`);
  return piece as Words<unknown>;
}

/** What a piece says to a viewer. A piece with no words fails here, by name. */
export async function say(family: string, name: string, data: unknown, viewer: Viewer): Promise<string[]> {
  return (await words(family, name))(data, viewer);
}

/** Of the pieces a registry holds, those with no words, as `<family>/<name>`. A registry's test expects none. */
export async function wordless(family: string, names: Iterable<string>): Promise<string[]> {
  const silent: string[] = [];
  for (const name of names) {
    await words(family, name).catch(() => silent.push(`${family}/${name}`));
  }
  return silent;
}
