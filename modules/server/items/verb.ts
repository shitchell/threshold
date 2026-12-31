import { readdirSync } from 'node:fs';

/**
 * A verb's mechanics, the default export of `verbs/<verb>.ts`: what one use does to the instance that is used — its
 * state after it, or that it is used up — or why it cannot be used. What the use means is not the verb's to say.
 */
export type Verb = (state: Readonly<Record<string, unknown>>) => { state: Record<string, unknown> } | { usedUp: true } | { refused: string };

const folder = new URL('./verbs/', import.meta.url);

/** Every verb the server knows, found by its file: adding one adds a file there and edits none. */
export const verbs = new Map<string, Verb>();
for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')).sort()) {
  verbs.set(file.slice(0, -'.ts'.length), ((await import(new URL(file, folder).href)) as { default: Verb }).default);
}
