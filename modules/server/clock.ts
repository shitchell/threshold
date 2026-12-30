/** The one clock behind every timer of a server. */
export interface Clock {
  /** Milliseconds since this clock started. */
  now(): number;
  /** Runs `run` once, `ms` from now. Calling what it returns takes the timer back. */
  after(ms: number, run: () => void): () => void;
}

/** A clock that only moves when it is told to. */
export interface ManualClock extends Clock {
  /** Moves time on by `ms`, running every timer that falls due on the way, in the order they fall due. */
  advance(ms: number): void;
}

/** The clock of the machine. A timer of it never keeps the process alive: a server lives for as long as it listens. */
export function realClock(): Clock {
  const started = Date.now();
  return {
    now: () => Date.now() - started,
    after: (ms, run) => {
      const timer = setTimeout(run, ms).unref();
      return () => clearTimeout(timer);
    },
  };
}

export function manualClock(): ManualClock {
  interface Timer {
    due: number;
    set: number;
    run: () => void;
  }
  const timers: Timer[] = [];
  let now = 0;
  let set = 0;

  return {
    now: () => now,
    after: (ms, run) => {
      const timer = { due: now + ms, set: set++, run };
      timers.push(timer);
      return () => {
        const at = timers.indexOf(timer);
        if (at >= 0) timers.splice(at, 1);
      };
    },
    advance: (ms) => {
      const until = now + ms;
      for (;;) {
        timers.sort((a, b) => a.due - b.due || a.set - b.set);
        const next = timers[0];
        if (next === undefined || next.due > until) break;
        timers.shift();
        now = next.due;
        next.run();
      }
      now = until;
    },
  };
}

export type ClockKind = 'real' | 'manual';
export const clocks: Record<ClockKind, () => Clock> = { real: realClock, manual: manualClock };
