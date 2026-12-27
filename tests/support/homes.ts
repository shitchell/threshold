import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GlobalSetupContext } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    /** The folder of this run that holds the home of each of its test files. */
    homes: string;
  }
}

/**
 * Vitest runs this once, before the first test file (`vitest.config.ts`): it makes the folder in which `home.ts` gives
 * each test file its home, and removes it, with all of them, when the run is over — also the home of a file whose
 * tests were all left out by `-t`, for which no `afterAll` would run.
 */
export default function homes({ provide }: GlobalSetupContext): () => void {
  const folder = mkdtempSync(join(tmpdir(), 'threshold-test-'));
  provide('homes', folder);
  return () => rmSync(folder, { recursive: true, force: true });
}
