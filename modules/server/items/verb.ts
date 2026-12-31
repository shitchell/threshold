import { readdirSync } from 'node:fs';

/**
 * A verb, the default export of `verbs/<verb>.ts`: whether a use of it takes an aim, and its mechanics — what one use
 * does to the instance that is used: its state after it, that it is used up, that it is kept as it is, or why it
 * cannot be used. What the use means is not the verb's to say.
 */
export interface Verb {
  /** A use of it is aimed at a thing: one of the things here, where the meaning names no targets of its own. */
  readonly aimed: boolean;
  spend(state: Readonly<Record<string, unknown>>): { state: Record<string, unknown> } | { usedUp: true } | { kept: true } | { refused: string };
}

const folder = new URL('./verbs/', import.meta.url);

/** Every verb the server knows, found by its file: adding one adds a file there and edits none. */
export const verbs = new Map<string, Verb>();
for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')).sort()) {
  verbs.set(file.slice(0, -'.ts'.length), ((await import(new URL(file, folder).href)) as { default: Verb }).default);
}
