import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';

/**
 * The report of one run of `gate chunk`, `gate phase`, `gate member` or `gate test`: a file of that run's own, in the
 * folder `gate` of the caller's home — of the temporary folder, where the caller names no home. Its first line names
 * it, with the pid of the run and the load; each line the run writes follows as it is written, and among them, written
 * here alone, `started: <a member, or a file of gate test>` as each starts; its last line is `exit <n>`. A call that
 * was cut off, or that outlived the call that made it, is read there, and `gate wait` waits on it.
 */

/** The load of the machine over the last minute, as the first line and the aggregate line give it. */
export const load = (): string => `load ${(loadavg()[0] ?? 0).toFixed(1)}`;

/**
 * Begins the report of this process's run in `folder` and prints its first line. The pid is in the file's name, so two
 * runs at once never write one file. It gives what adds a line to the report, and gives that line back.
 */
export function begin(folder: string, run: string): (line: string) => string {
  const path = join(folder, `${run}.${process.pid}.txt`);
  const add = (line: string): string => {
    appendFileSync(path, `${line}\n`);
    return line;
  };
  mkdirSync(folder, { recursive: true });
  rmSync(path, { force: true });
  console.log(add(`report: ${path} · pid ${process.pid} · ${load()}`));
  return add;
}

/** The newest report in `folder`, by when each file was made: nothing, where it holds none. */
export function newest(folder: string): string | undefined {
  const made = (existsSync(folder) ? readdirSync(folder) : []).map((name) => ({ path: join(folder, name), at: statSync(join(folder, name)).birthtimeMs }));
  return made.sort((one, other) => one.at - other.at).at(-1)?.path;
}

/** Whether a process is there: one that is another user's is. */
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (thrown) {
    return (thrown as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * Waits for the run that the report at `path` names, for `most` seconds at most. Once the report's last line is
 * `exit <n>`: its last eight lines, and that code. When the pid it names is gone and it has no such line: one line,
 * and 1. When the time is over: one line — the seconds since the report was made, the members whose lines it holds
 * after `ended`, and after `running` what it says has started and holds no such line for — and 4, which no verdict
 * of the gate uses.
 */
export async function wait(path: string, most: number): Promise<{ lines: string[]; exit: number }> {
  const until = Date.now() + most * 1000;
  const pid = Number(/ · pid (\d+) · /.exec(readFileSync(path, 'utf8'))?.[1]);
  for (;;) {
    // Whether the run is gone is asked before the report is read: a run that ends in between has written its last line.
    const gone = !alive(pid);
    const lines = readFileSync(path, 'utf8').split('\n').filter((line) => line !== '');
    const exit = /^exit (\d+)$/.exec(lines.at(-1) ?? '')?.[1];
    if (exit !== undefined) return { lines: lines.slice(-8), exit: Number(exit) };
    if (gone) return { lines: ['ended with no verdict'], exit: 1 };
    if (Date.now() >= until) {
      const ended = lines.flatMap((line) => /^ended: (\S+) /.exec(line)?.[1] ?? []);
      const running = lines.flatMap((line) => /^started: (.+)$/.exec(line)?.[1] ?? []).filter((each) => !ended.includes(each));
      const named = [...(ended.length > 0 ? [`ended ${ended.join(' ')}`] : []), ...(running.length > 0 ? [`running ${running.join(' ')}`] : [])];
      const began = Math.round((Date.now() - statSync(path).birthtimeMs) / 1000);
      return { lines: [`still running · ${began} s · ${named.join(' · ') || 'nothing has started'}`], exit: 4 };
    }
    await new Promise((resume) => setTimeout(resume, 200));
  }
}
