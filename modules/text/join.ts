import { userInfo } from 'node:os';
import { ConnectionError, connect, type Session } from '../shared/client';
import { readProfile, readStarted, writeProfile } from './files';
import type { Io } from './io';

/**
 * Joins as the traveler `--as` names: the first use of a name is first contact, and later uses present the session
 * its profile kept. The session it gives already holds the view and the commands.
 */
export async function join(io: Io, options: { '--as'?: string; '--url'?: string }): Promise<Session> {
  const name = options['--as'] ?? userInfo().username;
  const profile = readProfile(io.home, name);
  const url = options['--url'] ?? io.url ?? readStarted(io.home)?.url;
  if (url === undefined) {
    throw new ConnectionError('cannot connect: no server is up for this home. Start one with `threshold up`, or name one with --url.');
  }

  const session = await connect(await io.open(url), { session: profile?.session, name, surface: { kind: 'text', role: 'primary' } });
  if (session.welcome.session !== undefined) writeProfile(io.home, name, { session: session.welcome.session });
  await session.request((seq) => ({ type: 'ping', seq }));
  return session;
}
