import { Unanswered } from '../../shared/client';
import { answerDeadline } from '../deadline';
import { forgetStarted, readStarted } from '../files';
import { UsageError, type Io } from '../io';
import { alive, running } from '../process';

export const card = 'down                          stop the server that up started for this home';

/** How long a server gets to stop when asked, in milliseconds, before it is killed. */
const PATIENCE = 5000;
const STEP = 20;

export default async function (args: string[], io: Io): Promise<number> {
  if (args.length > 0) throw new UsageError('threshold down');
  const started = readStarted(io.home);
  if (started === undefined) {
    io.err('no server is up for this home: there is nothing to stop');
    return 2;
  }
  if (!(await running(started))) {
    forgetStarted(io.home);
    io.err(`no server is up for this home: the one at ${started.url} · pid ${started.pid} was already gone`);
    return 2;
  }

  // The answer of a server that is asked to stop is that its process ends.
  const deadline = await answerDeadline();
  const asked = Date.now();
  process.kill(started.pid, 'SIGTERM');
  for (let waited = 0; alive(started.pid); waited += STEP) {
    if (Date.now() - asked >= deadline * 1000) throw new Unanswered(deadline);
    if (waited >= PATIENCE) process.kill(started.pid, 'SIGKILL');
    await new Promise((step) => setTimeout(step, STEP));
  }
  forgetStarted(io.home);
  io.out(`down ${started.url} · pid ${started.pid}`);
  return 0;
}
