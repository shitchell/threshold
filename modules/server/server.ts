import type { Socket } from '../shared/client';
import { PROTOCOL, decode, encode, type ClientMessage, type Message, type ServerMessage } from '../shared/wire';
import type { Catalogue } from './boot';
import type { Clock } from './clock';
import { setting, type Config } from './config';
import { answer as truth, holdFor, type Held } from './dev';
import { answered, events, type Unit } from './dispatch';
import { node, type Node } from './node';
import { seeded } from './random';
import { Rooms, type Refusal, type Room } from './rooms';
import { Sessions, type Session } from './sessions';
import type { Store } from './store';

export interface ServerOptions {
  /** The seed of the one generator every random draw comes from. */
  seed: number;
  /** The clock behind every timer. */
  clock: Clock;
  config: Config;
  /** Started for development: the dev channel is open. */
  dev: boolean;
  /** The Games it serves, as the loader left them. */
  catalogue: Catalogue;
  /** Where what it keeps is kept. */
  store: Store;
}

type Hello = Extract<ClientMessage, { type: 'hello' }>;

/** One authoritative server: it holds the Realm, and every connection is accepted here, whatever carried it. */
export class Server {
  readonly clock: Clock;
  readonly dev: boolean;
  readonly realm: Node;
  readonly store: Store;
  private readonly rooms: Rooms;
  private readonly diagnostics: Catalogue['diagnostics'];
  private readonly sessions = new Sessions();
  /** What the dev channel reads, where this server has one. */
  private readonly held: Held | undefined;

  constructor(options: ServerOptions) {
    this.clock = options.clock;
    this.dev = options.dev;
    this.store = options.store;
    this.diagnostics = options.catalogue.diagnostics;
    this.realm = node({ id: 'lan', type: 'realm', tags: ['locked'] });
    for (const [name, value] of Object.entries(options.config)) this.realm.state.set(name, value);
    this.rooms = new Rooms(this.realm, options.catalogue, seeded(options.seed), options.store);
    this.held = options.dev ? holdFor(this.rooms, this.clock, options.seed) : undefined;
  }

  /** Takes one new connection: it says hello, is welcomed or told why not, and then its requests are answered. */
  accept(socket: Socket): void {
    const send = (message: ServerMessage) => socket.send(encode(message));
    const bye = (reason: string) => {
      send({ type: 'bye', reason });
      socket.close();
    };
    let session: Session | undefined;

    socket.listen({
      frame: (frame) => {
        let message: Message;
        try {
          message = decode(frame);
        } catch (error) {
          return bye((error as Error).message);
        }
        if (message.type === 'dev') {
          try {
            return truth(message, this.held).forEach(send);
          } catch (error) {
            return bye(`the dev channel could not answer that: ${(error as Error).message}`);
          }
        }
        if (session !== undefined) return this.answer(message, session, socket, send, bye);
        if (message.type !== 'hello') return bye('a connection starts with hello');

        const joined = this.join(message, socket);
        if ('refused' in joined) return bye(joined.refused);
        session = joined.session;
        send({
          type: 'welcome',
          session: { id: session.id, secret: session.secret },
          traveler: { name: session.traveler.name },
          role: joined.role,
          realm: { name: setting(this.realm, 'realmName') },
          diagnostics: this.diagnostics.entries().length,
        });
        this.sessions.open(session, socket, send);
        send(this.rooms.view(session.traveler));
        send(this.rooms.commands(session.traveler));
      },
      closed: () => {
        if (session !== undefined) this.sessions.release(session, socket);
      },
    });
  }

  private join(hello: Hello, connection: object) {
    if (hello.protocol !== PROTOCOL) {
      return { refused: `this server speaks protocol ${PROTOCOL}, and the client speaks protocol ${hello.protocol}: update the older of the two` };
    }
    if (hello.surface.kind === 'stage') return { refused: 'this server has no stage yet' };
    const attached = this.sessions.attach(hello);
    if ('refused' in attached) return attached;
    if (attached.first) this.rooms.arrive(attached.session.traveler);
    return { session: attached.session, role: this.sessions.role(attached.session, connection, hello.surface.role) };
  }

  /**
   * Tells everyone in a Room what a unit did there: each traveler's session an event for each effect they may see, and
   * every connection that is open, but for the one that asked, the view and the commands as they now are. Of a refused
   * unit nobody is told: nothing applied.
   */
  private tell(room: Room, unit: Unit, asked: object): void {
    if (!unit.accepted) return;
    const kept = setting(this.realm, 'backlogSize');
    for (const traveler of room.present.keys()) {
      this.sessions.tell(traveler, events(unit, traveler.name).map((event) => ({ type: 'event' as const, ...event })), kept);
      for (const [connection, send] of this.sessions.of(traveler)?.connections ?? []) {
        if (connection === asked) continue;
        send(this.rooms.view(traveler));
        send(this.rooms.commands(traveler));
      }
    }
  }

  /**
   * Answers one request of a welcomed session on one of its connections: for an act, what it did is told to everyone
   * in its Room; where the request is accepted, the view and the commands as they now are; and then `done`.
   */
  private answer(message: Message, { traveler }: Session, connection: object, send: (message: ServerMessage) => void, bye: (reason: string) => void): void {
    const done = (re: number, refusal?: Refusal) => {
      if (refusal !== undefined) return send({ type: 'done', re, accepted: false, reason: refusal });
      send(this.rooms.view(traveler));
      send(this.rooms.commands(traveler));
      send({ type: 'done', re, accepted: true });
    };

    switch (message.type) {
      case 'ping':
        return send({ type: 'done', re: message.seq, accepted: true });
      case 'act':
      case 'answer': {
        const room = this.rooms.of(traveler);
        return this.rooms.act(traveler, message.type === 'answer' ? answered(message) : message, (unit) => {
          this.tell(room, unit, connection);
          done(message.seq, unit.refusal);
        });
      }
      case 'enter':
        return done(message.seq, this.rooms.enter(traveler, message.to, message.as, (room, unit) => this.tell(room, unit, connection)));
      case 'leave':
        return done(message.seq, this.rooms.leave(traveler));
      case 'door':
      case 'takeover':
      case 'setting':
        return done(message.seq, { kind: 'not-built' });
      default:
        return bye(`a welcomed client does not send ${message.type}`);
    }
  }
}
