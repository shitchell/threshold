import { userInfo } from 'node:os';
import { ConnectionError, connect, type Session } from '../shared/client';
import type { ServerMessage } from '../shared/wire';
import type { Viewer } from '../shared/words';
import { answerDeadline } from './deadline';
import { logCommand, readProfile, readStarted, writeProfile } from './files';
import type { Io } from './io';

/** A name joined to a server: its session there, and what its profile is kept under. */
export interface Joined {
  session: Session;
  /** The name of the profile: what `--as` said. */
  name: string;
  /** The address the server is reached at. */
  url: string;
  /** Who the lines are worded for: this traveler, by name. */
  viewer: Viewer;
  /** This call made the traveler: the server gave a session that the profile did not keep. */
  made: boolean;
  /** How long each answer of the server is waited for, in seconds: the setting `answerDeadline`, as this call read it. */
  deadline: number;
}

/** The address of the server a call reaches: what `--url` says, or `THRESHOLD_URL`, or the server `up` started for this home. */
export function serverUrl(io: Io, options: { '--url'?: string }): string {
  const url = options['--url'] ?? io.url ?? readStarted(io.home)?.url;
  if (url === undefined) {
    throw new ConnectionError('cannot connect: no server is up for this home. Start one with `threshold up`, or name one with --url.');
  }
  return url;
}

/**
 * Joins as the traveler `--as` names: the first use of a name on a server is first contact there, and later uses
 * present the session its profile kept for that server. It asks for the role of the surface that controls, or, as
 * `watch` does, for a companion's; the server's welcome says which it got. The session it gives already holds the view
 * and the commands, and its stream holds, unheard, what the server kept for it while it was away. Each answer of the
 * server — the welcome, and the `done` of every request of the session — is waited for as long as the setting
 * `answerDeadline` says.
 */
export async function join(io: Io, options: { '--as'?: string; '--url'?: string }, role: 'primary' | 'companion' = 'primary'): Promise<Joined> {
  const name = options['--as'] ?? userInfo().username;
  const profile = readProfile(io.home, name);
  const url = serverUrl(io, options);

  const kept = profile.servers[url]?.session;
  // A session that cannot be kept leaves its name taken on that server and held by nobody: the profile is written before the server is asked for one.
  if (kept === undefined) writeProfile(io.home, name, profile);

  const socket = await io.open(url);
  const deadline = await answerDeadline();
  const session = await connect(socket, { session: kept, name, surface: { kind: 'text', role, ...(profile.units === undefined ? {} : { units: profile.units }) } }, undefined, deadline);
  const given = session.welcome.session;
  if (given !== undefined && (given.id !== kept?.id || given.secret !== kept.secret)) {
    writeProfile(io.home, name, { ...profile, servers: { ...profile.servers, [url]: { session: { id: given.id, secret: given.secret }, printed: {} } } });
  }
  await session.request((seq) => ({ type: 'ping', seq }));
  return { session, name, url, viewer: { units: profile.units ?? 'metric', name: session.welcome.traveler?.name }, made: given !== undefined && given.id !== kept?.id, deadline };
}

/**
 * Joins for a call that sends no command of its own: `look`, `wait`, `play`, `watch`. Where such a call makes the traveler, that
 * is one line of the session log, written as the command that makes them when the log is played and changes nothing
 * else: `cy> look`.
 */
export async function arrive(io: Io, options: { '--as'?: string; '--url'?: string }, role: 'primary' | 'companion' = 'primary'): Promise<Joined> {
  const joined = await join(io, options, role);
  if (joined.made) logCommand(io.home, joined.name, 'look', true);
  return joined;
}

/**
 * What the server sent a session before its first command, in order: the events among it are its backlog. It is the
 * first thing to ask of a session that has just joined, and it is asked once: it reads the session's stream.
 */
export function missed(session: Session): ServerMessage[] {
  const heard: ServerMessage[] = [];
  let before = true;
  session.listen((message) => {
    if (before) heard.push(message);
  });
  before = false;
  return heard;
}
