import { Inbox, type Socket } from '../../shared/client';

/** Two ends in one process: what one sends, the other is handed, in order, a step later. */
function pair(): [Socket, Socket] {
  const inboxes = [new Inbox(), new Inbox()] as const;
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    queueMicrotask(() => {
      inboxes[0].end();
      inboxes[1].end();
    });
  };
  const end = (mine: Inbox, theirs: Inbox): Socket => ({
    send: (frame) => {
      if (open) queueMicrotask(() => theirs.push(frame));
    },
    close,
    drop: close,
    listen: (to) => mine.listen(to),
  });
  return [end(inboxes[0], inboxes[1]), end(inboxes[1], inboxes[0])];
}

/** The in-memory transport of a server: each call makes a connection the server has accepted, and gives the client's end. */
export function memory(server: { accept(socket: Socket): void }): () => Socket {
  return () => {
    const [client, served] = pair();
    server.accept(served);
    return client;
  };
}
