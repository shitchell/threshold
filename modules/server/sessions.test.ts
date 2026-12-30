import { describe, expect, it } from 'vitest';
import { Sessions, type Session } from './sessions';
import { attach, detach, type Connection } from './surfaces';

const joined = (sessions: Sessions, hello: Parameters<Sessions['attach']>[0]) => {
  const result = sessions.attach(hello);
  if ('refused' in result) throw new Error(`refused: ${result.refused}`);
  return result;
};

describe('sessions', () => {
  it('mints an id and a secret on first contact, different for each session', () => {
    const sessions = new Sessions();
    const ada = joined(sessions, { name: 'ada' });
    const bo = joined(sessions, { name: 'bo' });
    expect(ada.first).toBe(true);
    expect(ada.session.traveler.name).toBe('ada');
    expect(ada.session.id).not.toBe(bo.session.id);
    expect(ada.session.secret).not.toBe(bo.session.secret);
    expect(ada.session.secret.length).toBeGreaterThanOrEqual(32);
  });

  it('gives the holder of an id and its secret the same session back', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    const back = joined(sessions, { session: { id: session.id, secret: session.secret }, name: 'ada' });
    expect(back.first).toBe(false);
    expect(back.session).toBe(session);
  });

  it.each(['a\nb', '\u001fA', 'ada\u0000', '\u007f', 'a\u0085b'])('refuses a first hello whose name holds a control character: %j', (name) => {
    expect(new Sessions().attach({ name })).toEqual({ refused: 'a name holds no control character' });
  });

  it.each(['A', 'José Ñ', 'card A', '-_-', '名前', '🙂'])('takes any other name that is not empty: %j', (name) => {
    expect(joined(new Sessions(), { name }).session.traveler.name).toBe(name);
  });

  it('refuses a known id with the wrong secret', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    expect(sessions.attach({ session: { id: session.id, secret: 'guessed' }, name: 'ada' })).toHaveProperty('refused');
  });

  it('takes an id it does not know as first contact, and mints a new one', () => {
    const sessions = new Sessions();
    const fresh = joined(sessions, { session: { id: 'from-before-the-restart', secret: 's' }, name: 'ada' });
    expect(fresh.first).toBe(true);
    expect(fresh.session.id).not.toBe('from-before-the-restart');
  });

  it('refuses first contact with no name, or with a name another session holds', () => {
    const sessions = new Sessions();
    joined(sessions, { name: 'ada' });
    expect(sessions.attach({})).toHaveProperty('refused');
    expect(sessions.attach({ name: 'ada' })).toHaveProperty('refused');
  });
});

describe('what a session is told of what happened', () => {
  const event = (rev: number) => ({ type: 'event' as const, rev, kind: 'add', data: {}, audience: 'room' as const });
  const revs = (sent: { rev: number }[]) => sent.map(({ rev }) => rev);
  /** A surface of a session, attached with the role it asks for, and what it was sent. */
  const surface = (sessions: Sessions, session: Session, asked: 'primary' | 'companion' = 'primary') => {
    const sent: { rev: number }[] = [];
    const connection: Connection = { kind: 'text', session, send: (message) => sent.push(message as { rev: number }) };
    attach(connection, asked);
    sessions.open(session, connection);
    return { sent, connection };
  };

  it('with nothing connected, events are kept; the next primary is handed them in order, and the one after it nothing', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    sessions.tell(session.traveler, [event(3), event(4)], 200);

    const first = surface(sessions, session);
    detach(first.connection);
    const second = surface(sessions, session);
    expect(revs(first.sent)).toEqual([3, 4]);
    expect(second.sent).toEqual([]);
  });

  it('with a primary connected, an event is sent on it and is not kept', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    const open = surface(sessions, session);
    sessions.tell(session.traveler, [event(5)], 200);
    detach(open.connection);

    const later = surface(sessions, session);
    expect(revs(open.sent)).toEqual([5]);
    expect(later.sent).toEqual([]);
  });

  it('with only a companion connected, an event is sent on it and kept as well: the companion takes nothing from the backlog, and the next primary is handed it', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    sessions.tell(session.traveler, [event(1)], 200);
    const companion = surface(sessions, session, 'companion');
    expect(companion.sent).toEqual([]);
    sessions.tell(session.traveler, [event(2)], 200);
    expect(revs(companion.sent)).toEqual([2]);
    const primary = surface(sessions, session);
    expect(revs(primary.sent)).toEqual([1, 2]);
    expect(revs(companion.sent)).toEqual([2]);
  });

  it('keeps the latest only: with room for two, the first of three is dropped', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    sessions.tell(session.traveler, [event(1)], 2);
    sessions.tell(session.traveler, [event(2), event(3)], 2);
    expect(revs(surface(sessions, session).sent)).toEqual([2, 3]);
  });

  it('delivered is the rev of the last event a primary was sent: it does not move while events are only kept', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    sessions.tell(session.traveler, [event(7)], 200);
    expect(session.delivered).toBe(0);
    surface(sessions, session);
    expect(session.delivered).toBe(7);
    sessions.tell(session.traveler, [event(9)], 200);
    expect(session.delivered).toBe(9);
  });

  it('a traveler of no session here is told nothing, and nothing breaks', () => {
    expect(() => new Sessions().tell({ name: 'nobody' }, [event(1)], 200)).not.toThrow();
  });
});
