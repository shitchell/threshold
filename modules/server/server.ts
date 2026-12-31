import type { Socket } from '../shared/client';
import { PROTOCOL, decode, encode, type ClientMessage, type Message, type ServerMessage } from '../shared/wire';
import type { Catalogue } from './boot';
import type { Clock } from './clock';
import { ConfigError, setting, type Config } from './config';
import { answer as truth, holdFor, type Held } from './dev';
import { answered, type Unit } from './dispatch';
import { node, type Node } from './node';
import { seeded } from './random';
import { Rooms, type Refusal, type Room, type Told } from './rooms';
import { milliseconds } from './rooms/settings';
import { Sessions, type Session } from './sessions';
import type { Store } from './store';
import { attach, controls, detach, own, place, project, roleOf, shownBy, stagesOf, surfaceOf, takeover, type Connection } from './surfaces';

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
  /** How long a traveler's place is held with nothing of theirs connected, in milliseconds: after a text surface, and after any other. */
  private readonly place: { textLease: number; grace: number };
  /** The hold of each session with nothing connected, as what takes its timer back. */
  private readonly holds = new Map<Session, () => void>();
  /** The kind of the surface each traveler last connected. */
  private readonly kinds = new WeakMap<Session['traveler'], Connection['kind']>();

  constructor(options: ServerOptions) {
    this.clock = options.clock;
    this.dev = options.dev;
    this.store = options.store;
    this.diagnostics = options.catalogue.diagnostics;
    this.realm = node({ id: 'lan', type: 'realm', tags: ['locked'] });
    for (const [name, value] of Object.entries(options.config)) this.realm.state.set(name, value);
    const duration = (name: 'textLease' | 'grace' | 'textAllowance'): number => {
      const written = setting(this.realm, name);
      const ms = milliseconds(written);
      if (ms === undefined) throw new ConfigError(`the setting ${name} is a duration, and ${JSON.stringify(written)} is none: write 30s, or 2min`);
      return ms;
    };
    duration('textAllowance');
    this.place = { textLease: duration('textLease'), grace: duration('grace') };
    this.rooms = new Rooms(this.realm, options.catalogue, seeded(options.seed), options.store, this.clock);
    this.rooms.ticked = (room, unit) => this.tell(room, unit);
    this.rooms.sent = (traveler) => void this.moving(traveler, undefined, (told) => this.rooms.leave(traveler, told));
    this.rooms.onText = (traveler) => this.kinds.get(traveler) === 'text';
    this.held = options.dev ? holdFor(this.rooms, this.clock, options.seed, this.diagnostics) : undefined;
  }

  /** Takes one new connection: it says hello, is welcomed or told why not, and then its requests are answered. */
  accept(socket: Socket): void {
    const send = (message: ServerMessage) => socket.send(encode(message));
    const bye = (reason: string) => {
      send({ type: 'bye', reason });
      socket.close();
    };
    let surface: Connection | undefined;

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
        if (surface !== undefined) return this.answer(message, surface, bye);
        if (message.type !== 'hello') return bye('a connection starts with hello');

        const joined = this.join(message, send);
        if ('refused' in joined) return bye(joined.refused);
        surface = joined.surface;
        const { session } = surface;
        send({
          type: 'welcome',
          ...(session === undefined ? {} : { session: { id: session.id, secret: session.secret }, traveler: { name: session.traveler.name }, role: roleOf(surface) }),
          realm: { name: setting(this.realm, 'realmName') },
          diagnostics: this.diagnostics.entries().length,
        });
        if (session === undefined) return;
        this.connected(session);
        this.sessions.open(session, surface);
        this.show(surface);
      },
      closed: () => {
        if (surface === undefined) return;
        detach(surface);
        if (surface.session !== undefined) this.hold(surface.session, surface.kind);
      },
    });
  }

  /**
   * The surface a `hello` makes. A stage belongs to no session: it is a surface at once, and shows nothing until it
   * joins a Room. Any other is a surface of its session, with the role it is given there.
   */
  private join(hello: Hello, send: Connection['send']): { surface: Connection } | { refused: string } {
    if (hello.protocol !== PROTOCOL) {
      return { refused: `this server speaks protocol ${PROTOCOL}, and the client speaks protocol ${hello.protocol}: update the older of the two` };
    }
    const { kind, publicView, role } = hello.surface;
    if (kind === 'stage') return { surface: { kind, send } };
    const attached = this.sessions.attach(hello);
    if ('refused' in attached) return attached;
    const { traveler } = attached.session;
    this.kinds.set(traveler, kind);
    if (attached.first) {
      this.rooms.arrive(traveler, (room, unit) => this.events(room, unit));
      this.refresh(this.rooms.of(traveler));
    }
    const surface: Connection = { kind, session: attached.session, send, ...(publicView === undefined ? {} : { publicView }) };
    attach(surface, role);
    return { surface };
  }

  /** Something of a session has connected: its hold is over, and its traveler, where they were away, is back as they were. */
  private connected(session: Session): void {
    this.holds.get(session)?.();
    this.holds.delete(session);
    this.refresh(this.rooms.absent(session.traveler, false));
  }

  /**
   * A surface of a session has gone. With nothing of it connected any more, its traveler's place is held: for
   * `textLease` where the last to go was a text surface — a one-shot command disconnects, so the lease runs from the
   * session's last command, and each command renews it (N4) — and for `grace` after any other. When the hold runs
   * out they are away, and keep their place.
   */
  private hold(session: Session, kind: Connection['kind']): void {
    if (session.surfaces.size > 0) return;
    this.holds.get(session)?.();
    const over = () => {
      this.holds.delete(session);
      this.refresh(this.rooms.absent(session.traveler, true));
    };
    this.holds.set(session, this.clock.after(kind === 'text' ? this.place.textLease : this.place.grace, over));
  }

  /** Shows every connected surface of a Room how it now is, but for the one that asked, where one did: each traveler's, and each stage. */
  private refresh(room: Room | undefined, asked?: Connection): void {
    if (room === undefined) return;
    for (const traveler of room.present.keys()) {
      for (const surface of this.sessions.of(traveler)?.surfaces ?? []) {
        if (surface !== asked) this.show(surface);
      }
    }
    for (const stage of stagesOf(room)) this.show(stage);
  }

  /**
   * Runs what may take a traveler from one Room to another: an `enter`, a `leave`, an elimination that sends them back to the hub, which no surface asked for. Everyone in a Room is told what a
   * unit of it did there, as that unit ends. Then, where the traveler is in another Room than before, every connected
   * surface of the Room they left and of the Room they came into, but for the one that asked, is shown how its Room
   * now is: who is in a Room has changed, whether or not a unit did anything there.
   */
  private moving(traveler: Session['traveler'], asked: Connection | undefined, move: (told: Told) => Refusal | undefined): Refusal | undefined {
    const from = this.rooms.of(traveler);
    const refusal = move((room, unit) => this.events(room, unit));
    const to = this.rooms.of(traveler);
    if (to !== from) for (const room of [from, to]) this.refresh(room, asked);
    return refusal;
  }

  /** Sends a surface the view and the commands as they now are for it: of the Room its traveler is in, or of the Room a stage shows. */
  private show(surface: Connection): void {
    const room = surface.session === undefined ? shownBy(surface) : this.rooms.of(surface.session.traveler);
    if (room === undefined) return;
    const told = project(room, surfaceOf(surface));
    surface.send(told.view());
    surface.send(told.commands((traveler) => this.rooms.commands(traveler)));
  }

  /**
   * Tells everyone in a Room what a unit did there, each surface as `project` says: the session of each traveler an
   * event for each effect they may be told, and each stage of the Room likewise. Of a refused unit nobody is told:
   * nothing applied.
   */
  private events(room: Room, unit: Unit): void {
    if (!unit.accepted) return;
    const kept = setting(this.realm, 'backlogSize');
    for (const traveler of room.present.keys()) this.sessions.tell(traveler, project(room, own(traveler)).events(unit), kept);
    for (const stage of stagesOf(room)) {
      for (const event of project(room, surfaceOf(stage)).events(unit)) stage.send(event);
    }
  }

  /**
   * Tells everyone in a Room what a unit did there, and then shows every surface that is connected, but for the one
   * that asked, where one did, the view and the commands as they now are. Of a refused unit nobody is told or shown
   * anything: nothing applied.
   */
  private tell(room: Room, unit: Unit, asked?: Connection): void {
    this.events(room, unit);
    if (unit.accepted) this.refresh(room, asked);
  }

  /** A stage joins the live Room with this join code, and shows it from here on. Gives why not, where there is none. */
  private stage(surface: Connection, code: string): Refusal | undefined {
    const room = this.rooms.byCode(code);
    if (room === undefined) return { kind: 'no-such-room', word: code, known: this.rooms.all().map((each) => each.code) };
    place(surface, room);
    return undefined;
  }

  /**
   * Answers one request of a welcomed surface. Intake: what would change anything is actioned only where it came from
   * the primary of its session — a companion may send `takeover`, which demotes the old primary in the same step and
   * tells it, a stage may say which Room it shows, any surface of a session may ask for a door card, which changes
   * nothing, and nothing else of either is actioned. For an act, what it
   * did is told to everyone in its Room; where the request is accepted, the view and the commands as they now are;
   * and then `done`.
   */
  private answer(message: Message, surface: Connection, bye: (reason: string) => void): void {
    const { send, session } = surface;
    const refuse = (re: number, reason: Refusal) => send({ type: 'done', re, accepted: false, reason });
    const done = (re: number, refusal?: Refusal) => {
      if (refusal !== undefined) return refuse(re, refusal);
      this.show(surface);
      send({ type: 'done', re, accepted: true });
    };
    const notPrimary = (): Refusal => ({ kind: 'not-primary', surface: roleOf(surface) ?? 'stage' });

    switch (message.type) {
      case 'ping':
        return send({ type: 'done', re: message.seq, accepted: true });
      case 'door': {
        if (session === undefined) return refuse(message.seq, notPrimary());
        const found = this.rooms.card(session.traveler, message.to);
        if ('refusal' in found) return refuse(message.seq, found.refusal);
        send({ type: 'card', card: found.card });
        return done(message.seq);
      }
      case 'takeover': {
        if (session === undefined) return refuse(message.seq, notPrimary());
        for (const demoted of takeover(surface)) this.show(demoted);
        this.sessions.open(session, surface);
        return done(message.seq);
      }
      case 'act':
      case 'answer':
      case 'enter':
      case 'leave':
      case 'setting':
        break;
      default:
        return bye(`a welcomed client does not send ${message.type}`);
    }

    if (session === undefined && message.type === 'enter') return done(message.seq, this.stage(surface, message.to));
    if (session === undefined || !controls(surface)) return refuse(message.seq, notPrimary());
    const { traveler } = session;
    switch (message.type) {
      case 'act':
      case 'answer': {
        const room = this.rooms.of(traveler);
        return this.rooms.act(traveler, message.type === 'answer' ? answered(message) : message, (unit) => {
          this.tell(room, unit, surface);
          done(message.seq, unit.refusal);
        });
      }
      case 'enter':
        return done(message.seq, this.moving(traveler, surface, (told) => this.rooms.enter(traveler, message.to, message.as, message.confirm === true, told)));
      case 'leave':
        return done(message.seq, this.moving(traveler, surface, (told) => this.rooms.leave(traveler, told)));
      case 'setting':
        return refuse(message.seq, { kind: 'not-built' });
    }
  }
}
