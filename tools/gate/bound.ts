import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import type { Result } from './checks';

/**
 * The bound of a member: the seconds it is given to end in. Every process a member starts carries the member's mark
 * in its environment, and so does every process that one starts — a server too, which `up` puts in a session of its
 * own and leaves to init. A member that has not ended at its bound has failed, and whatever carries its mark is ended.
 */

/** The name under which a process carries the marks of the members it was started under: a gate that a test of another gate's C2 runs adds its own. */
const MARKS = 'GATE_STARTED_UNDER';

const running = new AsyncLocalStorage<string>();

/** The environment of a process that the member running here starts: this process's, with the member's mark added. */
export function marked(): NodeJS.ProcessEnv {
  const mark = running.getStore();
  return mark === undefined ? process.env : { ...process.env, [MARKS]: `${process.env[MARKS] ?? ''}${mark} ` };
}

/** The processes whose environment holds the mark. One that has ended holds none, and one of another user's cannot be read. */
function carrying(mark: string): number[] {
  return readdirSync('/proc').filter((name) => /^\d+$/.test(name)).map(Number).filter((pid) => {
    try {
      return readFileSync(`/proc/${pid}/environ`, 'utf8').includes(mark);
    } catch {
      return false;
    }
  });
}

/** Ends every process that carries the mark, and looks again until none does: one may have started another meanwhile. It looks a hundred times at most. */
async function end(mark: string): Promise<void> {
  for (let look = 0; look < 100; look += 1) {
    const found = carrying(mark);
    if (found.length === 0) return;
    for (const pid of found) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // It ended between the look and the signal.
      }
    }
    await new Promise((resume) => setTimeout(resume, 50));
  }
}

/**
 * Runs a member under a bound of `seconds`. What it gives inside the bound is its result. At the bound everything it
 * started is ended and its result is the bound's, whatever it gives or throws afterwards.
 */
export function within(seconds: number, run: () => Result | Promise<Result>): Promise<Result> {
  const mark = randomUUID();
  return new Promise((resolve, reject) => {
    let late = false;
    const bound = setTimeout(() => {
      late = true;
      void end(mark).then(() => resolve({ state: 'fail', detail: `did not end within ${seconds} s`, failures: [] }));
    }, seconds * 1000);
    const inside = (settle: () => void): void => {
      if (late) return;
      clearTimeout(bound);
      settle();
    };
    running.run(mark, async () => run()).then(
      (result) => inside(() => resolve(result)),
      (thrown: unknown) => inside(() => reject(thrown)),
    );
  });
}
