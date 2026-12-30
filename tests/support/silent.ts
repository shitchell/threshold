import { createHash } from 'node:crypto';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { WebSocketServer } from 'ws';
import { decode, encode } from '../../modules/shared/wire';

/**
 * A stand-in for a server that takes a connection and then stops answering, as a process of its own, so that `down`
 * has a pid to ask: `node --import tsx tests/support/silent.ts <how>`. It prints the port it listens on, does not stop
 * when it is asked to, and ends when whoever started it closes its input.
 *
 * - `tcp` takes the connection and never answers the opening of the WebSocket.
 * - `ws` opens the WebSocket, takes every frame, and sends none: no answer, and no goodbye either.
 * - `welcome` welcomes a hello, and answers no request.
 * - `event` welcomes a hello, and answers the first request with one event and its `done`: the command list that
 *   follows an event never comes.
 */
const how = process.argv[2];

process.on('SIGTERM', () => {});
process.stdin.resume().on('end', () => process.exit(0));

const listening = (server: { address(): AddressInfo | string | null }) => () => console.log((server.address() as AddressInfo).port);

if (how === 'tcp' || how === 'ws') {
  const taken: Socket[] = [];
  const server = createServer((socket) => {
    taken.push(socket);
    socket.on('error', () => {});
    socket.once('data', (opening) => {
      if (how === 'tcp') return;
      const key = /^sec-websocket-key: (.*)\r$/im.exec(opening.toString())?.[1] ?? '';
      const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
      socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    });
  });
  server.listen(0, '127.0.0.1', listening(server));
} else {
  const sockets = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  sockets.on('listening', listening(sockets));
  sockets.on('connection', (socket) => {
    let answered = false;
    socket.on('message', (frame) => {
      const message = decode(String(frame));
      if (message.type === 'hello') {
        socket.send(encode({ type: 'welcome', traveler: { name: message.name ?? 'ada' }, role: 'primary', realm: { name: 'silent' }, diagnostics: 0 }));
      } else if (how === 'event' && !answered && 'seq' in message) {
        answered = true;
        socket.send(encode({ type: 'event', rev: 1, kind: 'set', data: {}, audience: 'room' }));
        socket.send(encode({ type: 'done', re: message.seq, accepted: true }));
      }
    });
  });
}
