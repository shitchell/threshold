import type { Socket } from '../shared/client';
import { joinCode } from '../shared/ids';
import { PROTOCOL, decode, encode, type ClientMessage, type Message, type ServerMessage } from '../shared/wire';
import type { Clock } from './clock';
import { setting, type Config } from './config';
import { Hub } from './hub';
import { node, type Node } from './node';
import { seeded } from './random';
import { Sessions, type Session } from './sessions';

export interface ServerOptions {
  /** The seed of the one generator every random draw comes from. */
  seed: number;
  /** The clock behind every timer. */
  clock: Clock;
  config: Config;
  /** Started for development: the dev channel is open. */
  dev: boolean;
}

type Hello = Extract<ClientMessage, { type: 'hello' }>;
type Refusal = { kind: string };

/** One authoritative server: it holds the Realm, and every connection is accepted here, whatever carried it. */
export class Server {
  readonly clock: Clock;
  readonly dev: boolean;
  readonly realm: Node;
  private readonly hub: Hub;
  private readonly sessions = new Sessions();

  constructor(options: ServerOptions) {
    this.clock = options.clock;
    this.dev = options.dev;
    const random = seeded(options.seed);
    this.realm = node({ id: 'lan', type: 'realm', tags: ['locked'] });
    for (const [name, value] of Object.entries(options.config)) this.realm.state.set(name, value);
    this.hub = new Hub(node({ id: 'hub', type: 'game' }, this.realm), joinCode(random, new Set()));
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
        if (session !== undefined) return this.answer(message, send, bye);
        if (message.type !== 'hello') return bye('a connection starts with hello');

        const joined = this.join(message, socket);
        if ('refused' in joined) return bye(joined.refused);
        session = joined.session;
        send({
          type: 'welcome',
          session: { id: session.id, secret: session.secret },
          traveler: { name: session.traveler.name },
          role: joined.role,
          realm: { name: setting(this.hub.node, 'realmName') },
          diagnostics: 0,
        });
        send(this.hub.view());
        send(this.hub.commands());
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
    if (attached.first) this.hub.arrive(attached.session.traveler);
    return { session: attached.session, role: this.sessions.role(attached.session, connection, hello.surface.role) };
  }

  private answer(message: Message, send: (message: ServerMessage) => void, bye: (reason: string) => void): void {
    const done = (re: number, refusal?: Refusal) =>
      send(refusal === undefined ? { type: 'done', re, accepted: true } : { type: 'done', re, accepted: false, reason: refusal });

    switch (message.type) {
      case 'ping':
        return done(message.seq);
      case 'act':
        if (!this.hub.commands().commands.some((command) => command.name === message.name)) {
          return done(message.seq, { kind: 'no-such-command' });
        }
        send(this.hub.view());
        send(this.hub.commands());
        return done(message.seq);
      case 'door':
      case 'enter':
      case 'leave':
      case 'takeover':
      case 'answer':
      case 'setting':
        return done(message.seq, { kind: 'not-built' });
      default:
        return bye(`a welcomed client does not send ${message.type}`);
    }
  }
}
