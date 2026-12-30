import type { Clock } from '../clock';
import type { Raised } from '../spines';

/** A Room's clocks, by name: a step's, a turn's, a condition's. Each is a timer that raises an action when it runs out (ARCH 4.2). */
export interface Clocks {
  /**
   * Starts the clock `name`: it runs for `ms`, and then `raised` is raised in the Room. With `late`, the allowance of
   * the traveler it waits for (`textAllowance`, N5), it starts that much later. A clock of that name that runs
   * already is taken back first.
   */
  start(name: string, ms: number, raised: Raised, late?: number): void;
  /** How long the clock `name` has left to run, in milliseconds: all of it until it has started. Nothing where no such clock runs. */
  left(name: string): number | undefined;
  /** Takes the clock `name` back: it raises nothing. */
  stop(name: string): void;
  /** Takes every clock back. */
  clear(): void;
}

/** The clocks of one Room, on the server's clock: `ran` is handed what each raises as it runs out. */
export function clocks(clock: Clock, ran: (raised: Raised) => void): Clocks {
  const running = new Map<string, { ms: number; due: number; cancel: () => void }>();
  const stop = (name: string) => {
    running.get(name)?.cancel();
    running.delete(name);
  };
  return {
    start: (name, ms, raised, late = 0) => {
      stop(name);
      const over = () => {
        running.delete(name);
        ran(raised);
      };
      running.set(name, { ms, due: clock.now() + late + ms, cancel: clock.after(late + ms, over) });
    },
    left: (name) => {
      const found = running.get(name);
      return found === undefined ? undefined : Math.min(found.ms, found.due - clock.now());
    },
    stop,
    clear: () => [...running.keys()].forEach(stop),
  };
}
