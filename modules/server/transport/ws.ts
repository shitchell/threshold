import type { AddressInfo } from 'node:net';
import { WebSocketServer } from 'ws';
import { overWebSocket, type Socket } from '../../shared/client';

export interface Listening {
  /** The address a client connects to. */
  url: string;
  /** Ends every connection and frees the port. */
  close(): Promise<void>;
}

/** The WebSocket transport of a server: it listens at `at` (port 0 is any free port) and hands the server each connection. */
export function listen(server: { accept(socket: Socket): void }, at: { host: string; port: number }): Promise<Listening> {
  return new Promise((resolve, reject) => {
    const sockets = new WebSocketServer(at);
    sockets.once('error', reject);
    sockets.on('connection', (socket) => server.accept(overWebSocket(socket)));
    sockets.once('listening', () => {
      const { port } = sockets.address() as AddressInfo;
      resolve({
        url: `ws://${at.host}:${port}`,
        close: () =>
          new Promise((closed) => {
            for (const socket of sockets.clients) socket.terminate();
            sockets.close(() => closed());
          }),
      });
    });
  });
}
