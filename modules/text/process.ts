import { connect } from 'node:net';
import type { Started } from './files';

/** Whether a process with this pid is running. */
export function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Whether something takes connections at the address `url` names. */
function listening(url: string): Promise<boolean> {
  const { hostname, port } = new URL(url);
  return new Promise((answer) => {
    const socket = connect({ host: hostname, port: Number(port) });
    socket.once('connect', () => {
      socket.destroy();
      answer(true);
    });
    socket.once('error', () => answer(false));
  });
}

/**
 * Whether the server `up` started for a home still runs: its pid is a process, and its address takes connections.
 * The pid alone does not say so: once the server is gone, its pid may be given to any other process.
 */
export async function running(started: Started): Promise<boolean> {
  return alive(started.pid) && (await listening(started.url));
}
