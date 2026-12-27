import { excepted, unit, type Result } from '../checks';
import { noVitest, read, tests } from '../tree';

/** C2 unit: the whole Vitest run, against the baseline and the exceptions. */
export default async function unitTests(): Promise<Result> {
  const run = await tests();
  if (run === undefined) return noVitest;
  const baseline: unknown = (JSON.parse(read('.ai/gate-baseline.json') ?? '{}') as { C2?: { run?: unknown } }).C2?.run;
  if (typeof baseline !== 'number') return { state: 'fail', detail: '.ai/gate-baseline.json holds no count at C2.run', failures: [] };
  return unit(run, baseline, excepted(read('.ai/gate-exceptions.md') ?? '', 'C2'));
}
