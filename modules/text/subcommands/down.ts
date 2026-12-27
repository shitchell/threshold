import { forgetStarted, readStarted } from '../files';
import { UsageError, type Io } from '../io';
import { alive } from '../process';

export const card = 'down                          stop the server that up started for this home';

/** How long a server gets to stop when asked, in milliseconds, before it is killed. */
const PATIENCE = 5000;
const STEP = 20;

export default async function (args: string[], io: Io): Promise<number> {
  if (args.length > 0) throw new UsageError('threshold down');
  const running = readStarted(io.home);
  if (running === undefined) {
    io.err('no server is up for this home: there is nothing to stop');
    return 2;
  }

  if (alive(running.pid)) process.kill(running.pid, 'SIGTERM');
  for (let waited = 0; alive(running.pid); waited += STEP) {
    if (waited >= PATIENCE) process.kill(running.pid, 'SIGKILL');
    await new Promise((step) => setTimeout(step, STEP));
  }
  forgetStarted(io.home);
  io.out(`down ${running.url} · pid ${running.pid}`);
  return 0;
}
