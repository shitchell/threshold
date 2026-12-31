import { ConnectionError, connect, type Session, type Socket } from '../../shared/client';
import { answerDeadline } from '../deadline';
import { readProfile } from '../files';
import { commandsLine, eventLines, refusalWords } from '../print';
import { typed, type Sent } from '../send';
import type { Offered, Reply } from './play';

/** A surface a play holds open beside its one-shot calls: the companion of a traveler's session, or a stage of the Room with this join code. */
export type Which = { companion: string } | { stage: string };

/**
 * The surfaces one play holds open, each opened at its first use and held to the end of the play: for the home whose
 * profiles keep each traveler's session, on the server at `url`.
 */
export function surfaces(reach: { home: string; url(): string; open(): Promise<Socket> }) {
  const open = new Map<string, Session>();

  /** A second connection of a traveler's session, which asks for the companion role. */
  const companion = async (name: string): Promise<Session> => {
    const kept = readProfile(reach.home, name).servers[reach.url()]?.session;
    if (kept === undefined) throw new ConnectionError(`${name} has no session on this server, and a companion is a second surface of one: ${name} sends a command first`);
    const session = await connect(await reach.open(), { session: kept, name, surface: { kind: 'text', role: 'companion' } }, undefined, await answerDeadline());
    await session.request((seq) => ({ type: 'ping', seq }));
    return session;
  };

  /** A stage that has joined the Room with this code. */
  const stage = async (code: string): Promise<Session> => {
    const session = await connect(await reach.open(), { surface: { kind: 'stage' } }, undefined, await answerDeadline());
    const { done } = await session.request((seq) => ({ type: 'enter', seq, to: code, as: 'watch' }));
    if (done.accepted) return session;
    session.close();
    throw new ConnectionError(`a stage could not join the Room ${code}: ${await refusalWords(done.reason, { units: 'metric' })}`);
  };

  const held = async (which: Which): Promise<Session> => {
    const key = 'stage' in which ? `stage ${which.stage}` : `companion ${which.companion}`;
    const known = open.get(key);
    if (known !== undefined) return known;
    const session = 'stage' in which ? await stage(which.stage) : await companion(which.companion);
    open.set(key, session);
    return session;
  };

  return {
    /**
     * One line sent from a held surface: what it caused, then the commands of that surface, with why where it was
     * refused; exit code 0 accepted, 1 refused, 2 where it could not be sent. A companion's line is typed as the text
     * client types one: matched against what the surface was sent — the commands hidden from it too. A stage is
     * offered no command, so the runner plays the misbehaving client: the line is sent as an act, its first word the
     * name and the rest its text. Beside the reply, the command list the surface holds once the line has ended.
     */
    async send(which: Which, line: string): Promise<Reply & Offered> {
      try {
        const session = await held(which);
        const viewer = { units: 'metric' as const, name: session.welcome.traveler?.name };
        let sent: Sent;
        if ('stage' in which) {
          const [name = '', ...rest] = line.trim().split(/\s+/);
          const { done, received } = await session.request((seq) => ({ type: 'act', seq, name, ...(rest.length === 0 ? {} : { text: rest.join(' ') }) }));
          sent = { received: [...received, done], ...(done.accepted ? {} : { refusal: await refusalWords(done.reason, viewer) }) };
        } else {
          sent = await typed({ session, viewer }, line);
        }
        const list = session.commands();
        const commands = commandsLine(list);
        return {
          code: sent.refusal === undefined ? 0 : 1,
          lines: [...(await eventLines(sent.received, viewer)), sent.refusal === undefined ? commands : `${sent.refusal} · ${commands}`],
          offered: list?.commands ?? [],
          ...(list !== undefined && { both: list.wordNamingBoth }),
        };
      } catch (error) {
        if (!(error instanceof ConnectionError)) throw error;
        return { code: 2, lines: [error.message], offered: [] };
      }
    },

    /** Ends every surface that is held. */
    close(): void {
      for (const session of open.values()) session.close();
      open.clear();
    },
  };
}
