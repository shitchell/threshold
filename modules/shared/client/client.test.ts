import { describe, expect, it } from 'vitest';
import { world } from '../../../tests/support/in-process';
import { ConnectionError, connect } from './index';

const text = { kind: 'text', role: 'primary' } as const;

describe('a session over an injected socket, against the real server', () => {
  it('is welcomed with a minted session, and holds the view and the commands by the time its first request is done', async () => {
    const session = await connect(world().connect(), { name: 'ada', surface: text });
    expect(session.welcome.session?.secret).toBeTruthy();
    expect(session.welcome.traveler?.name).toBe('ada');
    const { done } = await session.request((seq) => ({ type: 'ping', seq }));
    expect(done.accepted).toBe(true);
    expect(session.view()?.blocks.map((block) => block.kind)).toEqual(['hall', 'inventory']);
    expect(session.commands()?.commands.map((command) => command.name)).toEqual(['look', 'inventory', 'mailbox', 'door', 'enter']);
  });

  it('numbers its requests, and each is closed by the done that carries its number', async () => {
    const session = await connect(world().connect(), { name: 'ada', surface: text });
    const [first, second] = await Promise.all([
      session.request((seq) => ({ type: 'ping', seq })),
      session.request((seq) => ({ type: 'act', seq, name: 'look' })),
    ]);
    expect(second.done.re).toBe(first.done.re + 1);
    expect(first.received).toEqual([]);
    expect(second.received.map((message) => message.type)).toEqual(['view', 'commands']);
  });

  it('is told by the server, not by itself, that an act which is no command here is refused', async () => {
    const session = await connect(world().connect(), { name: 'ada', surface: text });
    const { done } = await session.request((seq) => ({ type: 'act', seq, name: 'dance' }));
    expect(done.accepted).toBe(false);
    expect(done.reason?.kind).toBe('no-such-command');
  });

  it('is refused, with a done, a request this server does not yet act on', async () => {
    const session = await connect(world().connect(), { name: 'ada', surface: text });
    const { done } = await session.request((seq) => ({ type: 'enter', seq, to: 'text-adventure', as: 'play' }));
    expect(done.accepted).toBe(false);
  });

  it('fails to connect, in plain words, when the server ends the connection: another protocol', async () => {
    const joining = connect(world().connect(), { name: 'ada', surface: text }, 99);
    await expect(joining).rejects.toThrow(ConnectionError);
    await expect(joining).rejects.toThrow(/protocol 99/);
  });

  it('fails a request still open when the connection closes', async () => {
    const session = await connect(world().connect(), { name: 'ada', surface: text });
    const open = session.request((seq) => ({ type: 'ping', seq }));
    session.close();
    await expect(open).rejects.toThrow(ConnectionError);
  });
});
