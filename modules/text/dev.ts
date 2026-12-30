import { ConnectionError, Unanswered } from '../shared/client';
import { decode, encode, type ServerMessage } from '../shared/wire';
import { say } from '../shared/words';
import { answerDeadline } from './deadline';
import { readStarted } from './files';
import type { Io } from './io';

/** One question to the dev channel: what is asked, and what it is asked about. */
export interface Question {
  ask: string;
  code?: string;
  name?: string;
  last?: number;
  failed?: boolean;
  ms?: number;
}

type From<Type extends ServerMessage['type']> = Extract<ServerMessage, { type: Type }>;

/** How a question ended: the truth the server answered with, or its `done` that says why there is none. */
export type Answered = { truth: From<'truth'> } | { refused: From<'done'> };

/**
 * Asks the dev channel of a server one question, over a connection of its own that says no hello: it belongs to no
 * session, so asking makes no traveler. The server is the one `url` names, or `THRESHOLD_URL`, or the one `up` started.
 * Its answer is waited for as long as the setting `answerDeadline` says.
 */
export async function ask(io: Io, url: string | undefined, question: Question): Promise<Answered> {
  const at = url ?? io.url ?? readStarted(io.home)?.url;
  if (at === undefined) {
    throw new ConnectionError('cannot connect: no server is up for this home. Start one with `threshold up`, or name one with --url.');
  }
  const deadline = await answerDeadline();
  const socket = await io.open(at);
  let due: NodeJS.Timeout | undefined;
  try {
    return await new Promise<Answered>((answered, failed) => {
      due = setTimeout(() => {
        failed(new Unanswered(deadline));
        socket.drop();
      }, deadline * 1000);
      let truth: From<'truth'> | undefined;
      socket.listen({
        frame: (frame) => {
          let message;
          try {
            message = decode(frame);
          } catch (error) {
            return failed(new ConnectionError(`the server sent what this client cannot read: ${(error as Error).message}`));
          }
          if (message.type === 'truth') truth = message;
          if (message.type === 'bye') failed(new ConnectionError(`the server ended the connection: ${message.reason}`));
          if (message.type !== 'done') return;
          if (!message.accepted) return answered({ refused: message });
          if (truth === undefined) return failed(new ConnectionError('the server said it had answered, and sent no answer'));
          answered({ truth });
        },
        closed: () => failed(new ConnectionError('the server closed the connection')),
      });
      socket.send(encode({ type: 'dev', seq: 1, ...question }));
    });
  } finally {
    clearTimeout(due);
    socket.close();
  }
}

/** Asks one question and prints its answer in the words of `truth/<about>`: exit code 0. A refusal is printed in the words of its kind: exit code 1. */
export async function tell(io: Io, url: string | undefined, question: Question): Promise<number> {
  const answered = await ask(io, url, question);
  const viewer = { units: 'metric' as const };
  if ('truth' in answered) {
    for (const line of await say('truth', answered.truth.about, answered.truth.data, viewer)) io.out(line);
    return 0;
  }
  const reason = answered.refused.reason;
  for (const line of reason === undefined ? ['refused'] : await say('refusal', reason.kind, reason, viewer)) io.out(line);
  return 1;
}
