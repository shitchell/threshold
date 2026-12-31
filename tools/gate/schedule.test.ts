import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Result } from './checks';
import { schedule, type Ended, type Member } from './schedule';

const pass: Result = { state: 'pass', detail: 'all of it', failures: [] };
const fail: Result = { state: 'fail', detail: '1 errors', failures: [{ what: 'a.ts(1,1): error TS1', rerun: 'pnpm typecheck' }] };
const noSubject: Result = { state: 'skipped-no-subject', detail: 'switched off', failures: [] };

/** What the members of one run did, in the order it happened: `C1+` is C1 starting, `C1-` is C1 ending. */
let happened: string[];

/** A member that runs for `ms` and then gives `result`, or throws what `result` is when that is an error. */
const lasting = (id: string, ms: number, result: Result | Error = pass, after?: string[]): Member => ({
  id,
  after,
  run: () => {
    happened.push(`${id}+`);
    return new Promise((resolve, reject) => setTimeout(() => (result instanceof Error ? reject(result) : resolve(result)), ms));
  },
});

/** The four members of a chunk that run today, by how long each takes: C5 reads what C2 made. */
const chunk = (over: Record<string, Result | Error> = {}): Member[] => [
  lasting('C1', 3000, over.C1),
  lasting('C2', 5000, over.C2),
  { id: 'C3', run: noSubject },
  lasting('C4', 1000, over.C4),
  lasting('C5', 500, over.C5, ['C2']),
];

/** One run of the schedule over `members`: what each gave, and the milliseconds the whole of it took. */
async function run(members: Member[], serial: boolean): Promise<{ ended: Ended[]; took: number }> {
  happened = [];
  const started = Date.now();
  const all = schedule(members, { serial, bound: 900, ended: ({ id }) => void happened.push(`${id}-`) });
  await vi.runAllTimersAsync();
  return { ended: await all, took: Date.now() - started };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('schedule', () => {
  describe('side by side', () => {
    it('starts at once every member that reads no other, and a member that reads another when that one has ended', async () => {
      await run(chunk(), false);
      expect(happened).toEqual(['C1+', 'C2+', 'C4+', 'C4-', 'C1-', 'C2-', 'C5+', 'C5-']);
    });

    it('takes as long as its longest chain, and gives each member the seconds it ran for itself', async () => {
      const { ended, took } = await run(chunk(), false);
      expect(took).toBe(5500);
      expect(ended.map(({ id, seconds }) => [id, seconds])).toEqual([['C1', 3], ['C2', 5], ['C3', undefined], ['C4', 1], ['C5', 0.5]]);
    });

    it('gives the members in their order, whatever order they ended in', async () => {
      const { ended } = await run(chunk(), false);
      expect(ended.map(({ id }) => id)).toEqual(['C1', 'C2', 'C3', 'C4', 'C5']);
    });
  });

  describe('in series', () => {
    it('starts each member when the one before it has ended', async () => {
      await run(chunk(), true);
      expect(happened).toEqual(['C1+', 'C1-', 'C2+', 'C2-', 'C4+', 'C4-', 'C5+', 'C5-']);
    });

    it('takes as long as all its members together, each with the seconds it ran for', async () => {
      const { ended, took } = await run(chunk(), true);
      expect(took).toBe(9500);
      expect(ended.map(({ id, seconds }) => [id, seconds])).toEqual([['C1', 3], ['C2', 5], ['C3', undefined], ['C4', 1], ['C5', 0.5]]);
    });
  });

  describe('a member that has no subject', () => {
    it('is not run and not told of as ended: it has its result and no seconds', async () => {
      const { ended } = await run(chunk(), false);
      expect(ended[2]).toEqual({ id: 'C3', result: noSubject });
      expect(happened).not.toContain('C3-');
    });
  });

  describe('a member that fails while the others still run', () => {
    it('side by side, keeps its failure and lets the others end with theirs', async () => {
      const { ended } = await run(chunk({ C4: fail }), false);
      expect(happened.indexOf('C4-')).toBeLessThan(happened.indexOf('C2-'));
      expect(ended.map(({ result }) => result.state)).toEqual(['pass', 'pass', 'skipped-no-subject', 'fail', 'pass']);
      expect(ended[3]?.result).toEqual(fail);
    });

    it('gives what the run in series gives', async () => {
      const [beside, series] = [await run(chunk({ C4: fail }), false), await run(chunk({ C4: fail }), true)];
      expect(beside.ended).toEqual(series.ended);
    });
  });

  describe('a member that ends by throwing while the others still run', () => {
    const thrown = new Error('ENOTDIR: not a directory, scandir games\n    at somewhere');

    it('side by side, has failed with the first line of what it threw, and no member is missing', async () => {
      const { ended } = await run(chunk({ C1: thrown }), false);
      expect(happened.indexOf('C1-')).toBeLessThan(happened.indexOf('C2-'));
      expect(ended.map(({ id }) => id)).toEqual(['C1', 'C2', 'C3', 'C4', 'C5']);
      expect(ended[0]?.result).toEqual({ state: 'fail', detail: 'it ended by throwing: ENOTDIR: not a directory, scandir games', failures: [] });
      expect(ended.map(({ result }) => result.state)).toEqual(['fail', 'pass', 'skipped-no-subject', 'pass', 'pass']);
    });

    it('lets a member that reads it run all the same', async () => {
      const { ended } = await run(chunk({ C2: thrown }), false);
      expect(happened).toContain('C5-');
      expect(ended.map(({ result }) => result.state)).toEqual(['pass', 'fail', 'skipped-no-subject', 'pass', 'pass']);
    });

    it('gives what the run in series gives', async () => {
      const [beside, series] = [await run(chunk({ C1: thrown }), false), await run(chunk({ C1: thrown }), true)];
      expect(beside.ended).toEqual(series.ended);
      expect(series.ended[0]?.result.state).toBe('fail');
    });

    it('has failed too when it throws before it waits for anything', async () => {
      const member: Member = {
        id: 'C1',
        run: () => {
          throw new Error('at once');
        },
      };
      const { ended } = await run([member, lasting('C2', 1000)], false);
      expect(ended.map(({ result }) => result.state)).toEqual(['fail', 'pass']);
      expect(ended[0]?.result.detail).toBe('it ended by throwing: at once');
    });
  });

  describe('a member that has not ended within the bound', () => {
    const late: Result = { state: 'fail', detail: 'did not end within 900 s', failures: [] };
    /** A member that starts and never ends. */
    const endless = (id: string): Member => ({
      id,
      run: () => {
        happened.push(`${id}+`);
        return new Promise<Result>(() => undefined);
      },
    });
    /** The members of a chunk, with a C4 that never ends. */
    const stuck = (): Member[] => chunk().map((member) => (member.id === 'C4' ? endless('C4') : member));

    it('side by side, has failed with the line of the bound at the bound, and the others have what they have without it', async () => {
      const [{ ended, took }, without] = [await run(stuck(), false), await run(chunk(), false)];
      expect(ended[3]).toEqual({ id: 'C4', result: late, seconds: 900 });
      expect(ended.filter(({ id }) => id !== 'C4')).toEqual(without.ended.filter(({ id }) => id !== 'C4'));
      expect(took).toBe(900_000);
    });

    it('in series, has failed with that line too, and the member after it starts when the bound has ended it', async () => {
      const { ended, took } = await run(stuck(), true);
      expect(ended[3]).toEqual({ id: 'C4', result: late, seconds: 900 });
      expect(happened).toEqual(['C1+', 'C1-', 'C2+', 'C2-', 'C4+', 'C4-', 'C5+', 'C5-']);
      expect(ended.map(({ result }) => result.state)).toEqual(['pass', 'pass', 'skipped-no-subject', 'fail', 'pass']);
      expect(took).toBe(3000 + 5000 + 900_000 + 500);
    });

    it('keeps the result of a member that ends inside the bound, and its failure where it fails by itself', async () => {
      const { ended } = await run([lasting('C1', 899_000), lasting('C4', 899_000, fail)], false);
      expect(ended.map(({ result }) => result)).toEqual([pass, fail]);
    });

    it('gives no bound to a member that is other members: it ends when they have', async () => {
      const { ended } = await run([{ ...lasting('P1', 2_000_000), composed: true }], false);
      expect(ended).toEqual([{ id: 'P1', result: pass, seconds: 2000 }]);
    });
  });

  describe('told what to do as a member starts', () => {
    /** One run in which `C1>` is C1 named as starting. */
    async function told(members: Member[], serial: boolean): Promise<string[]> {
      happened = [];
      const all = schedule(members, { serial, bound: 900, started: (id) => void happened.push(`${id}>`), ended: ({ id }) => void happened.push(`${id}-`) });
      await vi.runAllTimersAsync();
      await all;
      return happened;
    }

    it('names each member that runs at the moment its run begins: side by side at once, and one that reads another when that one has ended', async () => {
      expect(await told(chunk(), false)).toEqual(['C1>', 'C1+', 'C2>', 'C2+', 'C4>', 'C4+', 'C4-', 'C1-', 'C2-', 'C5>', 'C5+', 'C5-']);
    });

    it('names each in series when the one before it has ended', async () => {
      expect(await told(chunk(), true)).toEqual(['C1>', 'C1+', 'C1-', 'C2>', 'C2+', 'C2-', 'C4>', 'C4+', 'C4-', 'C5>', 'C5+', 'C5-']);
    });

    it('names no member that has no subject, and none that is other members: what runs under that one is named by the schedule that runs it', async () => {
      expect(await told([{ ...lasting('P1', 1000), composed: true }, { id: 'P3', run: noSubject }, lasting('P2', 500, pass, ['P1'])], false)).toEqual(['P1+', 'P1-', 'P2>', 'P2+', 'P2-']);
    });
  });
});
