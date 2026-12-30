import { PROTOCOL, decode, encode, type ClientMessage, type Frame, type Message, type ServerMessage } from '../wire';
import unanswered from '../words/reply/unanswered';

/** Who is told what a socket receives. */
export interface Listener {
  frame(frame: Frame): void;
  /** Called once, when the other end is gone. */
  closed(): void;
}

/** One end of a connection. What carries it — a WebSocket, or memory — is its maker's business. */
export interface Socket {
  send(frame: Frame): void;
  close(): void;
  /** Ends the connection at once, with no goodbye: the other end does not answer. */
  drop(): void;
  /** Hands `to` every frame in order, those that came before this call included. */
  listen(to: Listener): void;
}

/** Holds what a socket receives until someone listens. A transport pushes into it. */
export class Inbox {
  private readonly waiting: Frame[] = [];
  private ended = false;
  private to: Listener | undefined;

  push(frame: Frame): void {
    if (this.ended) return;
    if (this.to === undefined) this.waiting.push(frame);
    else this.to.frame(frame);
  }

  end(): void {
    if (this.ended) return;
    this.ended = true;
    this.to?.closed();
  }

  listen(to: Listener): void {
    this.to = to;
    for (const frame of this.waiting.splice(0)) to.frame(frame);
    if (this.ended) to.closed();
  }
}

/** The part of a WebSocket this module uses: a browser's own, and the `ws` package's, both have it. */
export interface WebSocketLike {
  binaryType: string;
  readonly readyState: number;
  /** `any`, because each WebSocket types its own events. */
  onmessage: ((event: any) => void) | null;
  onclose: ((event: any) => void) | null;
  send(data: string | Uint8Array): void;
  close(): void;
  /** Ends the connection without the closing handshake. The `ws` package's has it; a browser's has only `close`. */
  terminate?(): void;
}

const OPEN = 1;

/** A WebSocket as a socket. */
export function overWebSocket(ws: WebSocketLike): Socket {
  const inbox = new Inbox();
  ws.binaryType = 'arraybuffer';
  ws.onmessage = (event: { data: string | ArrayBuffer }) =>
    inbox.push(typeof event.data === 'string' ? event.data : new Uint8Array(event.data));
  ws.onclose = () => inbox.end();
  return {
    send: (frame) => {
      if (ws.readyState === OPEN) ws.send(frame);
    },
    close: () => ws.close(),
    drop: () => (ws.terminate === undefined ? ws.close() : ws.terminate()),
    listen: (to) => inbox.listen(to),
  };
}

type FromServer<Type extends ServerMessage['type']> = Extract<ServerMessage, { type: Type }>;
type Hello = Extract<ClientMessage, { type: 'hello' }>;
/** The timer of an answer that is waited for, where there is a deadline. */
type Due = ReturnType<typeof setTimeout> | undefined;

/** There is no connection, or it ended. Its message is plain words. */
export class ConnectionError extends Error {}

/** An answer of the server did not come within the deadline, of so many seconds, and the connection was given up. */
export class Unanswered extends ConnectionError {
  constructor(readonly seconds: number) {
    super(unanswered({ seconds }, { units: 'metric' }).join(' '));
  }
}

/** How one request ended: its `done`, and what the server sent between the request and it. */
export interface Reply {
  done: FromServer<'done'>;
  received: ServerMessage[];
}

/** A welcomed connection: one surface of one session. */
export interface Session {
  readonly welcome: FromServer<'welcome'>;
  /** The view last sent, if any. */
  view(): FromServer<'view'> | undefined;
  /** The command list last sent, if any. */
  commands(): FromServer<'commands'> | undefined;
  /** Sends the message `make` builds around the next `seq`, and waits for the `done` that closes it. */
  request(make: (seq: number) => ClientMessage): Promise<Reply>;
  /**
   * Reads the stream: hands `to` every message the server sends that ends no request — an event, a view, a command
   * list — in order, those that came before this call first. `ended` is told if the connection ends.
   */
  listen(to: (message: ServerMessage) => void, ended?: (error: ConnectionError) => void): void;
  close(): void;
}

/**
 * Says hello over `socket`, and gives the session once the server has welcomed it. Given a `deadline`, in seconds, the
 * welcome and the `done` of each request are waited for that long and no longer: the connection is then dropped, and
 * what was waiting fails as `Unanswered`.
 */
export function connect(socket: Socket, who: Pick<Hello, 'session' | 'name' | 'surface'>, protocol = PROTOCOL, deadline?: number): Promise<Session> {
  return new Promise((resolve, reject) => {
    const open = new Map<number, { received: ServerMessage[]; settle(reply: Reply): void; fail(error: Error): void; due: Due }>();
    let view: FromServer<'view'> | undefined;
    let commands: FromServer<'commands'> | undefined;
    let seq = 0;
    let ended: ConnectionError | undefined;
    const unheard: ServerMessage[] = [];
    let listener: { message(message: ServerMessage): void; ended?: ((error: ConnectionError) => void) | undefined } | undefined;

    const end = (error: ConnectionError) => {
      if (ended !== undefined) return;
      ended = error;
      clearTimeout(welcomeDue);
      reject(error);
      for (const request of open.values()) {
        clearTimeout(request.due);
        request.fail(error);
      }
      open.clear();
      listener?.ended?.(error);
    };
    /** Starts the wait for one answer: the timer to clear once it has come. */
    const due = (): Due =>
      deadline === undefined
        ? undefined
        : setTimeout(() => {
            end(new Unanswered(deadline));
            socket.drop();
          }, deadline * 1000);
    const welcomeDue = due();
    const between = (message: ServerMessage) => {
      for (const request of open.values()) request.received.push(message);
      if (listener === undefined) unheard.push(message);
      else listener.message(message);
    };

    const session = (welcome: FromServer<'welcome'>): Session => ({
      welcome,
      view: () => view,
      commands: () => commands,
      request: (make) =>
        new Promise((settle, fail) => {
          if (ended !== undefined) return fail(ended);
          seq += 1;
          open.set(seq, { received: [], settle, fail, due: due() });
          socket.send(encode(make(seq)));
        }),
      listen: (to, whenEnded) => {
        listener = { message: to, ended: whenEnded };
        for (const message of unheard.splice(0)) to(message);
        if (ended !== undefined) whenEnded?.(ended);
      },
      close: () => {
        socket.close();
        end(new ConnectionError('this client closed the connection'));
      },
    });

    socket.listen({
      frame: (frame) => {
        let message: Message;
        try {
          message = decode(frame);
        } catch (error) {
          socket.close();
          return end(new ConnectionError(`the server sent what this client cannot read: ${(error as Error).message}`));
        }
        switch (message.type) {
          case 'welcome':
            clearTimeout(welcomeDue);
            return resolve(session(message));
          case 'bye':
            return end(new ConnectionError(`the server ended the connection: ${message.reason}`));
          case 'done': {
            const request = open.get(message.re);
            open.delete(message.re);
            clearTimeout(request?.due);
            return request?.settle({ done: message, received: request.received });
          }
          case 'view':
            view = message;
            return between(message);
          case 'commands':
            commands = message;
            return between(message);
          case 'card':
          case 'event':
          case 'ask':
          case 'diagnostics':
            return between(message);
        }
      },
      closed: () => end(new ConnectionError('the server closed the connection')),
    });

    socket.send(encode({ type: 'hello', protocol, ...who }));
  });
}
