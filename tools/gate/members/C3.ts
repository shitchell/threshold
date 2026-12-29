import type { Result } from '../checks';
import { scenarioFiles, scenarios } from '../scenarios';
import { ran, root } from '../tree';

/** C3 scenarios: the tree's own `threshold run` over every scenario file: none failed, none was skipped, files > 0. */
export default async function played(): Promise<Result> {
  const files = scenarioFiles(root);
  if (files.length === 0) return scenarios('C3', files, undefined);
  const run = await ran('bin/threshold', ['run', ...files]);
  if (run === undefined) return { state: 'skipped-no-threshold', detail: 'bin/threshold did not start · pnpm install --frozen-lockfile', failures: [] };
  return scenarios('C3', files, { lines: run.stdout.split('\n').filter((line) => line !== ''), exit: run.status });
}
