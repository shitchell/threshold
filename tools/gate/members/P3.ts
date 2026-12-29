import type { Result } from '../checks';
import { scenarioFiles, scenarios } from '../scenarios';
import { ran, root } from '../tree';

/**
 * P3 real processes: the tree's own `threshold run --ws` over every scenario file. Each file marked `ws` is played in
 * one process and then through `threshold up`, a `threshold do` process a line and a real socket, and the two
 * transcripts must be the same; files > 0.
 */
export default async function throughProcesses(): Promise<Result> {
  const files = scenarioFiles(root);
  if (files.length === 0) return scenarios('P3', files, undefined);
  const run = await ran('bin/threshold', ['run', '--ws', ...files]);
  if (run === undefined) return { state: 'skipped-no-threshold', detail: 'bin/threshold did not start · pnpm install --frozen-lockfile', failures: [] };
  return scenarios('P3', files, { lines: run.stdout.split('\n').filter((line) => line !== ''), exit: run.status });
}
