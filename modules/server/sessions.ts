import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

export interface Traveler {
  readonly name: string;
}

export type Role = 'primary' | 'companion';

/** One identity: an id and a secret minted on first contact, and the traveler they belong to. There is no account. */
export interface Session {
  readonly id: string;
  readonly secret: string;
  readonly traveler: Traveler;
  /** The connections that hold the primary role: never more than one. */
  readonly primaries: Set<object>;
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export class Sessions {
  private readonly byId = new Map<string, Session>();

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
    const session: Session = { id: randomUUID(), secret: randomBytes(24).toString('hex'), traveler: { name }, primaries: new Set() };
    this.byId.set(session.id, session);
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
  }
}
