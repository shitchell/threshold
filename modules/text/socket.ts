import { WebSocket } from 'ws';
import { ConnectionError, Unanswered, overWebSocket, type Socket } from '../shared/client';
import { answerDeadline } from './deadline';

/**
 * Opens a WebSocket to the server at `url`. Its opening is an answer of the server like any other: it is waited for as
 * long as the setting `answerDeadline` says, and then the socket is dropped.
 */
export async function open(url: string): Promise<Socket> {
  const deadline = await answerDeadline();
  return new Promise((resolve, reject) => {
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch (error) {
      return reject(new ConnectionError(`cannot connect to ${url}: ${(error as Error).message}`));
    }
    const made = overWebSocket(socket);
    const unopened = setTimeout(() => {
      reject(new Unanswered(deadline));
      socket.terminate();
    }, deadline * 1000);
    socket.once('open', () => {
      clearTimeout(unopened);
      resolve(made);
    });
    socket.once('error', (error) => {
      clearTimeout(unopened);
      reject(new ConnectionError(`cannot connect to ${url}: ${error.message}`));
    });
  });
}
