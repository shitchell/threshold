import { excepted, unit, type Result } from '../checks';
import { noVitest, read, tests } from '../tree';

/**
 * C2 unit: the whole Vitest run, against the baseline and the exceptions, a failed test named with what it said.
 * Asked for alone, it lists every failure.
 */
export default async function unitTests(ask: { alone?: true }): Promise<Result> {
  const run = await tests();
  if (run === undefined) return noVitest;
  const baseline: unknown = (JSON.parse(read('.ai/gate-baseline.json') ?? '{}') as { C2?: { run?: unknown } }).C2?.run;
  if (typeof baseline !== 'number') return { state: 'fail', detail: '.ai/gate-baseline.json holds no count at C2.run', failures: [] };
  const exceptions = excepted(read('.ai/gate-exceptions.md') ?? '', 'C2');
  const result = unit(run, baseline, exceptions, run.said);
  return ask.alone ? { ...result, every: true } : result;
}
