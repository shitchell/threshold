import { spawnSync } from 'node:child_process';
import type { Result } from '../checks';
import { at, root } from '../tree';

/** C1 types: `tsc --noEmit` over the tree's `tsconfig.json` exits 0, and it checked at least one file. */
export default function types(): Result {
  const tsc = spawnSync(at('node_modules/.bin/tsc'), ['-p', at('tsconfig.json'), '--noEmit', '--listFiles', '--pretty', 'false'], { cwd: root, encoding: 'utf8' });
  if (tsc.error !== undefined) return { state: 'skipped-no-tsc', detail: 'node_modules/.bin/tsc did not start · pnpm install --frozen-lockfile', failures: [] };
  const lines = `${tsc.stdout}${tsc.stderr}`.split('\n');
  const errors = lines.filter((line) => /error TS\d+:/.test(line));
  const files = lines.filter((line) => line.startsWith(`${root}/`) && !line.includes('/node_modules/')).length;
  const failures = errors.map((what) => ({ what, rerun: 'pnpm typecheck' }));
  if (files === 0) failures.push({ what: 'no file was checked', rerun: 'pnpm typecheck' });
  else if (tsc.status !== 0 && errors.length === 0) failures.push({ what: `tsc exited ${tsc.status}`, rerun: 'pnpm typecheck' });
  return { state: failures.length === 0 ? 'pass' : 'fail', detail: `${files} files · ${errors.length} errors`, failures };
}
