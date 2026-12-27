import { z } from 'zod';
import type { View } from '../wire/messages/view';
import { found } from '../words/found';

/** One piece of a view. Its kind names its schema here and its layout in `shared/words`, under `block/<kind>`. */
export type Block = View['blocks'][number];

/** The schema of one kind of block: the default export of `view/blocks/<kind>.ts`. A kind with no file fails here, by name. */
export async function schema(kind: string): Promise<z.ZodType<Block>> {
  const piece = await found(`block ${kind}`, [kind], () => import(`./blocks/${kind}.ts`));
  if (!(piece instanceof z.ZodType)) throw new Error(`block ${kind} has a file whose default export is not its schema`);
  return piece as z.ZodType<Block>;
}
