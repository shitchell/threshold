import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { inject } from 'vitest';

/**
 * Vitest runs this before each test file (`vitest.config.ts`): the file gets a new folder as `THRESHOLD_HOME`, in the
 * folder `homes.ts` made for the run and removes after it. A text client or a server the file starts as a process
 * takes this environment, so it keeps its profiles and its usage log there and not in the home of whoever started the
 * run. A test that passes a home of its own to the process keeps that one.
 */
process.env.THRESHOLD_HOME = mkdtempSync(join(inject('homes'), 'home-'));
