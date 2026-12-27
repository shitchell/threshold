import { userInfo } from 'node:os';
import { ConnectionError, connect, type Session } from '../shared/client';
import { readProfile, readStarted, writeProfile } from './files';
import type { Io } from './io';

/**
 * Joins as the traveler `--as` names: the first use of a name on a server is first contact there, and later uses
 * present the session its profile kept for that server. The session it gives already holds the view and the commands.
 */
export async function join(io: Io, options: { '--as'?: string; '--url'?: string }): Promise<Session> {
  const name = options['--as'] ?? userInfo().username;
  const profile = readProfile(io.home, name);
  const url = options['--url'] ?? io.url ?? readStarted(io.home)?.url;
  if (url === undefined) {
    throw new ConnectionError('cannot connect: no server is up for this home. Start one with `threshold up`, or name one with --url.');
  }

  const kept = profile.servers[url]?.session;
  // A session that cannot be kept leaves its name taken on that server and held by nobody: the profile is written before the server is asked for one.
  if (kept === undefined) writeProfile(io.home, name, profile);

  const session = await connect(await io.open(url), { session: kept, name, surface: { kind: 'text', role: 'primary' } });
  const given = session.welcome.session;
  if (given !== undefined && (given.id !== kept?.id || given.secret !== kept.secret)) {
    writeProfile(io.home, name, { servers: { ...profile.servers, [url]: { session: { id: given.id, secret: given.secret } } } });
  }
  await session.request((seq) => ({ type: 'ping', seq }));
  return session;
}
