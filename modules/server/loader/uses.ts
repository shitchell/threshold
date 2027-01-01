import type { Reason } from './judge';
import type { Def } from './shape';

type Test = { metric: string; atMost?: number | undefined; atLeast?: number | undefined; is?: boolean | undefined };
type When = { everyone?: Test; anyone?: Test };

/** The kind of the metric a Game knows by this name: its own, or a built-in. Nothing where it knows none: step 5 says so. */
export function kindOf(def: Def, name: string): string | undefined {
  const builtIn: Record<string, string> = { health: 'bounded', height: 'length', score: 'count' };
  return def.metrics?.[name]?.kind ?? (Object.hasOwn(builtIn, name) ? builtIn[name] : undefined);
}

/** Every test on a metric a Game writes, with where it is written: its triggers, each step's `until`, `core.resolve`, each condition's `while`. */
export function tests(def: Def): { at: string; test: Test }[] {
  const of = (at: string, when: When | undefined) => [when?.everyone, when?.anyone].flatMap((test) => (test === undefined ? [] : [{ at, test }]));
  const resolve = def.core?.resolve;
  return [
    ...(def.triggers ?? []).map((test, at) => ({ at: `triggers.${at}`, test })),
    ...Object.entries(def.rounds?.steps ?? {}).flatMap(([step, { until }]) => of(`rounds.steps.${step}.until`, until as When | undefined)),
    ...(typeof resolve === 'object' ? of('core.resolve.when', resolve.when as When) : []),
    ...Object.entries(def.conditions ?? {}).flatMap(([id, condition]) => (typeof condition === 'object' && condition.while !== undefined ? [{ at: `conditions.${id}.while`, test: condition.while }] : [])),
  ];
}

/**
 * Step 6 of the loader: each use of a metric against its kind (`v0:D49`). `costs` names a number; a test uses `is` on a
 * flag and `atMost` or `atLeast` on a number; `renew: 'round'` needs `rounds`. A use of a name that no metric has is
 * step 5's to refuse, and is passed over here.
 */
export function misuses(def: Def): Reason[] {
  const reasons: Reason[] = [];
  const misuse = (message: string, hint: string) => reasons.push({ code: 'metric-misuse', message, hint });
  for (const [step, written] of Object.entries(def.rounds?.steps ?? {})) {
    const costs = 'costs' in written ? written.costs : undefined;
    if (costs !== undefined && kindOf(def, costs) === 'flag') misuse(`rounds.steps.${step}.costs: ${costs} is a flag, and costs names a number`, 'name a metric that int() or budget() made');
  }
  for (const { at, test } of tests(def)) {
    const kind = kindOf(def, test.metric);
    if (kind === undefined) continue;
    const bounds = test.atMost !== undefined || test.atLeast !== undefined;
    if (kind === 'flag' && bounds) misuse(`${at}: ${test.metric} is a flag, and atMost and atLeast take a number`, 'test a flag with is');
    if (kind !== 'flag' && test.is !== undefined) misuse(`${at}: ${test.metric} is a number, and is takes a flag`, 'test a number with atMost or atLeast');
  }
  for (const [name, { opts }] of Object.entries(def.metrics ?? {})) {
    if (opts.renew === 'round' && def.rounds === undefined) misuse(`metrics.${name}: renew: 'round' needs rounds, and this Game has none`, 'add rounds, or leave renew out');
  }
  return reasons;
}
