import type { Session } from '../shared/client';
import type { Viewer } from '../shared/words';
import type { Io } from './io';
import { commandsLine, eventLines, wholeView } from './print';

/**
 * Follows on a surface that only looks on: prints its whole view and its commands, and then a line for each event as
 * it arrives, until `timeout` seconds have passed — or, with no timeout, until the connection ends.
 */
export async function follow(io: Io, session: Session, viewer: Viewer, timeout: number | undefined): Promise<void> {
  for (const line of [...(await wholeView(session, viewer)), commandsLine(session.commands())]) io.out(line);
  let printing = Promise.resolve();
  await new Promise<void>((resolve, reject) => {
    const over = timeout === undefined ? undefined : setTimeout(resolve, timeout * 1000);
    session.listen(
      (message) => {
        if (message.type !== 'event') return;
        printing = printing.then(async () => {
          for (const line of await eventLines([message], viewer)) io.out(line);
        });
      },
      (error) => {
        clearTimeout(over);
        reject(error);
      },
    );
  });
  await printing;
}
