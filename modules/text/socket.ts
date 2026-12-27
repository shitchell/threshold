import { WebSocket } from 'ws';
import { ConnectionError, overWebSocket, type Socket } from '../shared/client';

/** Opens a WebSocket to the server at `url`. */
export function open(url: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch (error) {
      return reject(new ConnectionError(`cannot connect to ${url}: ${(error as Error).message}`));
    }
    const made = overWebSocket(socket);
    socket.once('open', () => resolve(made));
    socket.once('error', (error) => reject(new ConnectionError(`cannot connect to ${url}: ${error.message}`)));
  });
}
