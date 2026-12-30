import type { Room } from '../rooms';
import type { Send, Session, Traveler } from '../sessions';

/** The kinds of surface. Text and stage are built; a browser says hello as one, and is a traveler's own surface. */
export type Kind = 'text' | 'browser' | 'stage';

/** The roles a surface of a session holds. A stage has none: the Room it shows owns it. */
export type Role = 'primary' | 'companion';

/** A surface as `project` reads it: its kind, whose it is, the role it holds, and what it says of the public view. */
export interface Surface {
  readonly kind: Kind;
  /** The traveler of its session. A stage is nobody's. */
  readonly traveler?: Traveler | undefined;
  readonly role?: Role | undefined;
  /** Whether it shows the public view, where it says so itself. */
  readonly publicView?: boolean | undefined;
}

/** One connection that was welcomed: a surface, and how it is sent a message. */
export interface Connection {
  readonly kind: Kind;
  /** The session it is a surface of. A stage belongs to none. */
  readonly session?: Session;
  /** What its `hello` said of the public view, where it said anything. */
  readonly publicView?: boolean;
  readonly send: Send;
}

/** How many surfaces of one session control at once: one (`v0:U1`). A session holds them as a set, so the number can change. */
const PRIMARIES = 1;

/** The Room each stage shows, and the stages of each Room. */
const shows = new WeakMap<Connection, Room>();
const stages = new WeakMap<Room, Set<Connection>>();

/**
 * A surface of a session attaches, and is given its role: primary where it asks for it and its session has none
 * connected, and companion otherwise. One that asks for companion is never primary by arriving.
 */
export function attach(connection: Connection, asked: Role | undefined): Role {
  const { session } = connection;
  if (session === undefined) throw new Error('a stage belongs to no session, and is given no role');
  session.surfaces.add(connection);
  if (asked === 'primary' && session.primaries.size < PRIMARIES) session.primaries.add(connection);
  return session.primaries.has(connection) ? 'primary' : 'companion';
}

/** The role a connection holds now. */
export function roleOf(connection: Connection): Role | undefined {
  if (connection.session === undefined) return undefined;
  return connection.session.primaries.has(connection) ? 'primary' : 'companion';
}

/** The check at intake: whether what this connection sends may change anything. Only a primary of its session does, and a session never has more of them than it may. */
export function controls(connection: Connection): boolean {
  const { session } = connection;
  return session !== undefined && session.surfaces.has(connection) && session.primaries.has(connection) && session.primaries.size <= PRIMARIES;
}

/**
 * A companion takes its session's primary role. Whoever held it is demoted in the same step, and given back to be
 * told. Of a stage, of a connection that is gone and of the primary itself nothing changes.
 */
export function takeover(connection: Connection): Connection[] {
  const { session } = connection;
  if (session === undefined || !session.surfaces.has(connection) || session.primaries.has(connection)) return [];
  const demoted = [...session.primaries].slice(0, session.primaries.size - PRIMARIES + 1);
  for (const each of demoted) session.primaries.delete(each);
  session.primaries.add(connection);
  return demoted;
}

/** A connection is gone, and with it the role it held and the Room it showed. Nothing is promoted in its place. */
export function detach(connection: Connection): void {
  connection.session?.primaries.delete(connection);
  connection.session?.surfaces.delete(connection);
  const room = shows.get(connection);
  if (room !== undefined) stages.get(room)?.delete(connection);
  shows.delete(connection);
}

/** A stage joins a Room: from here on it is one of that Room's stages, and of no other's. */
export function place(stage: Connection, room: Room): void {
  const was = shows.get(stage);
  if (was !== undefined) stages.get(was)?.delete(stage);
  shows.set(stage, room);
  stages.set(room, (stages.get(room) ?? new Set<Connection>()).add(stage));
}

/** The stages of a Room. */
export const stagesOf = (room: Room): Connection[] => [...(stages.get(room) ?? [])];

/** The Room a stage shows, once it has joined one. */
export const shownBy = (stage: Connection): Room | undefined => shows.get(stage);

/** A connection as `project` reads it. */
export const surfaceOf = (connection: Connection): Surface => ({ kind: connection.kind, traveler: connection.session?.traveler, role: roleOf(connection), publicView: connection.publicView });

/** The surface a traveler's next one-shot command is: their own text surface, in control. What a session with nothing connected is kept told as. */
export const own = (traveler: Traveler): Surface => ({ kind: 'text', traveler, role: 'primary' });
