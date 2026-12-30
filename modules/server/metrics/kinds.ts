import { readdirSync } from 'node:fs';
import type { Kind } from './kind';

const folder = new URL('./kinds/', import.meta.url);

/** Every kind of metric, found by its file: adding one adds a file there and edits none. */
export const kinds = new Map<string, Kind>();
for (const file of readdirSync(folder).filter((name) => name.endsWith('.ts')).sort()) {
  kinds.set(file.slice(0, -'.ts'.length), ((await import(new URL(file, folder).href)) as { default: Kind }).default);
}
