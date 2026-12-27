import type { Result } from './checks';

/** A member as the schedule takes it: what runs it — or, for one that cannot run, the result it has without running. */
export interface Member {
  id: string;
  run: (() => Result | Promise<Result>) | Result;
  /** The members whose output it reads: it starts when they have ended, and they stand before it in the list. */
  after?: string[] | undefined;
}

/** What a member gave, and the seconds it ran for: none where it did not run. */
export interface Ended {
  id: string;
  result: Result;
  seconds?: number;
}

/** A member that ends by throwing has failed: its verdict is not lost, and no other member's is. */
const threw = (thrown: unknown): Result => ({
  state: 'fail',
  detail: `it ended by throwing: ${(thrown instanceof Error ? thrown.message : String(thrown)).split('\n')[0]}`,
  failures: [],
});

/**
 * Runs the members and gives what each gave, in their order. Side by side, a member starts at once, or when the
 * members it reads have ended; in series, when every member before it has ended — the reference, where the two
 * differ on one tree. `ended` is told of each member that ran, at the moment it ends.
 */
export function schedule(members: Member[], how: { serial: boolean; ended?: (ended: Ended) => void }): Promise<Ended[]> {
  const running = new Map<string, Promise<Ended>>();
  for (const { id, run, after = [] } of members) {
    const first = how.serial ? [...running.values()] : after.map((each) => running.get(each));
    const timed = async (run: () => Result | Promise<Result>): Promise<Ended> => {
      await Promise.all(first);
      const started = Date.now();
      let result: Result;
      try {
        result = await run();
      } catch (thrown) {
        result = threw(thrown);
      }
      const ended = { id, result, seconds: (Date.now() - started) / 1000 };
      how.ended?.(ended);
      return ended;
    };
    running.set(id, typeof run === 'function' ? timed(run) : Promise.resolve({ id, result: run }));
  }
  return Promise.all(running.values());
}
