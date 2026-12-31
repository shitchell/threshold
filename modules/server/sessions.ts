import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { ServerMessage } from '../shared/wire';
import type { Connection } from './surfaces';

export interface Traveler {
  readonly name: string;
}

/** One event of the wire: one applied effect, as one traveler is told of it. */
export type Told = Extract<ServerMessage, { type: 'event' }>;

/** How a connection is sent a message. */
export type Send = (message: ServerMessage) => void;

/** One identity: an id and a secret minted on first contact, and the traveler they belong to. There is no account. */
export interface Session {
  readonly id: string;
  readonly secret: string;
  readonly traveler: Traveler;
  /** Its surfaces that hold the primary role: never more than one, which `surfaces` keeps so. */
  readonly primaries: Set<Connection>;
  /** Its surfaces that are connected. */
  readonly surfaces: Set<Connection>;
  /** The `rev` of the last event a primary of it was sent. */
  delivered: number;
  /** The events that happened while it had no primary connected, the latest last. */
  readonly backlog: Told[];
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export class Sessions {
  private readonly byId = new Map<string, Session>();
  private readonly byTraveler = new WeakMap<Traveler, Session>();

  /**
   * The session a `hello` belongs to. With an id this server knows and its secret, that session. With no session, or
   * one this server does not know, first contact: a new session for a traveler of the name given. A name holds no
   * control character: it is printed in a line, and one control character is what marks the id of a traveler's thing
   * off from every name (`travelerId`).
   */
  attach(hello: { session?: { id: string; secret: string }; name?: string }): { session: Session; first: boolean } | { refused: string } {
    const known = hello.session === undefined ? undefined : this.byId.get(hello.session.id);
    if (known !== undefined) {
      if (!same(known.secret, hello.session?.secret ?? '')) return { refused: 'that is not the secret of this session' };
      return { session: known, first: false };
    }

    const name = hello.name;
    if (name === undefined || name === '') return { refused: 'a first hello must say a name' };
    if (/\p{Cc}/u.test(name)) return { refused: 'a name holds no control character' };
    for (const session of this.byId.values()) {
      if (session.traveler.name === name) return { refused: `the name ${name} is taken here by another session` };
    }
    const session: Session = { id: randomUUID(), secret: randomBytes(24).toString('hex'), traveler: { name }, primaries: new Set(), surfaces: new Set(), delivered: 0, backlog: [] };
    this.byId.set(session.id, session);
    this.byTraveler.set(session.traveler, session);
    return { session, first: true };
  }

  /** The session of a traveler, where this server has one. */
  of(traveler: Traveler): Session | undefined {
    return this.byTraveler.get(traveler);
  }

  /**
   * A surface of the session has attached. One that holds the primary role is handed the backlog, in order: what the
   * session was told while nothing of it was in control. A companion is handed none of it, and takes none of it away.
   */
  open(session: Session, surface: Connection): void {
    if (!session.primaries.has(surface)) return;
    for (const event of session.backlog.splice(0)) {
      surface.send(event);
      session.delivered = event.rev;
    }
  }

  /**
   * Tells a traveler's session what happened: on every surface it has connected. While none of them is primary the
   * events are kept as well, in its backlog, which holds the last `kept` of them: its next primary is handed those.
   */
  tell(traveler: Traveler, events: Told[], kept: number): void {
    const session = this.byTraveler.get(traveler);
    if (session === undefined) return;
    for (const event of events) {
      for (const surface of session.surfaces) surface.send(event);
    }
    if (session.primaries.size > 0) {
      session.delivered = events.at(-1)?.rev ?? session.delivered;
      return;
    }
    session.backlog.push(...events);
    session.backlog.splice(0, Math.max(0, session.backlog.length - kept));
  }
}
