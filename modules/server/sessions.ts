import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { ServerMessage } from '../shared/wire';

export interface Traveler {
  readonly name: string;
}

export type Role = 'primary' | 'companion';

/** One event of the wire: one applied effect, as one traveler is told of it. */
export type Told = Extract<ServerMessage, { type: 'event' }>;

/** How a connection is sent a message. */
export type Send = (message: ServerMessage) => void;

/** One identity: an id and a secret minted on first contact, and the traveler they belong to. There is no account. */
export interface Session {
  readonly id: string;
  readonly secret: string;
  readonly traveler: Traveler;
  /** The connections that hold the primary role: never more than one. */
  readonly primaries: Set<object>;
  /** Its open connections, each with how it is sent to. */
  readonly connections: Map<object, Send>;
  /** The `rev` of the last event it was sent. */
  delivered: number;
  /** The events that happened while it had no connection open, the latest last. */
  readonly backlog: Told[];
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export class Sessions {
  private readonly byId = new Map<string, Session>();
  private readonly byTraveler = new WeakMap<Traveler, Session>();

  /**
   * The session a `hello` belongs to. With an id this server knows and its secret, that session. With no session, or
   * one this server does not know, first contact: a new session for a traveler of the name given.
   */
  attach(hello: { session?: { id: string; secret: string }; name?: string }): { session: Session; first: boolean } | { refused: string } {
    const known = hello.session === undefined ? undefined : this.byId.get(hello.session.id);
    if (known !== undefined) {
      if (!same(known.secret, hello.session?.secret ?? '')) return { refused: 'that is not the secret of this session' };
      return { session: known, first: false };
    }

    const name = hello.name;
    if (name === undefined || name === '') return { refused: 'a first hello must say a name' };
    for (const session of this.byId.values()) {
      if (session.traveler.name === name) return { refused: `the name ${name} is taken here by another session` };
    }
    const session: Session = { id: randomUUID(), secret: randomBytes(24).toString('hex'), traveler: { name }, primaries: new Set(), connections: new Map(), delivered: 0, backlog: [] };
    this.byId.set(session.id, session);
    this.byTraveler.set(session.traveler, session);
    return { session, first: true };
  }

  /** The role `connection` gets: primary only when it asks for it and its session has no primary connected. */
  role(session: Session, connection: object, asked: Role | undefined): Role {
    if (asked !== 'primary' || session.primaries.size > 0) return 'companion';
    session.primaries.add(connection);
    return 'primary';
  }

  /** `connection` is gone, and with it any role it held. */
  release(session: Session, connection: object): void {
    session.primaries.delete(connection);
    session.connections.delete(connection);
  }

  /** The session of a traveler, where this server has one. */
  of(traveler: Traveler): Session | undefined {
    return this.byTraveler.get(traveler);
  }

  /** `connection` is open: it is sent the session's backlog, in order, and from here on what the session is told. */
  open(session: Session, connection: object, send: Send): void {
    session.connections.set(connection, send);
    this.deliver(session, session.backlog.splice(0));
  }

  /**
   * Tells a traveler's session what happened: on every connection it has open, or, while it has none, into its
   * backlog, which keeps the last `kept` events.
   */
  tell(traveler: Traveler, events: Told[], kept: number): void {
    const session = this.byTraveler.get(traveler);
    if (session === undefined) return;
    if (session.connections.size > 0) return this.deliver(session, events);
    session.backlog.push(...events);
    session.backlog.splice(0, Math.max(0, session.backlog.length - kept));
  }

  private deliver(session: Session, events: Told[]): void {
    for (const event of events) {
      for (const send of session.connections.values()) send(event);
      session.delivered = event.rev;
    }
  }
}
