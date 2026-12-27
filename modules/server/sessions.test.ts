import { describe, expect, it } from 'vitest';
import { Sessions } from './sessions';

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

  it('gives the primary role to one connection of a session at a time, and only to one that asks', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    const [first, second, third] = [{}, {}, {}];
    expect(sessions.role(session, first, 'primary')).toBe('primary');
    expect(sessions.role(session, second, 'primary')).toBe('companion');
    sessions.release(session, first);
    expect(sessions.role(session, third, 'companion')).toBe('companion');
    expect(sessions.role(session, second, 'primary')).toBe('primary');
  });
});

describe('what a session is told of what happened', () => {
  const event = (rev: number) => ({ type: 'event' as const, rev, kind: 'add', data: {}, audience: 'room' as const });
  const revs = (sent: { rev: number }[]) => sent.map(({ rev }) => rev);

  it('with no connection open, events are kept; the next connection is handed them in order, and the one after it nothing', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    sessions.tell(session.traveler, [event(3), event(4)], 200);

    const first: { rev: number }[] = [];
    const second: { rev: number }[] = [];
    sessions.open(session, first, (message) => first.push(message as { rev: number }));
    sessions.release(session, first);
    sessions.open(session, second, (message) => second.push(message as { rev: number }));
    expect(revs(first)).toEqual([3, 4]);
    expect(second).toEqual([]);
  });

  it('with a connection open, an event is sent on it and is not kept', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    const open: { rev: number }[] = [];
    sessions.open(session, open, (message) => open.push(message as { rev: number }));
    sessions.tell(session.traveler, [event(5)], 200);
    sessions.release(session, open);

    const later: { rev: number }[] = [];
    sessions.open(session, later, (message) => later.push(message as { rev: number }));
    expect(revs(open)).toEqual([5]);
    expect(later).toEqual([]);
  });

  it('keeps the latest only: with room for two, the first of three is dropped', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    sessions.tell(session.traveler, [event(1)], 2);
    sessions.tell(session.traveler, [event(2), event(3)], 2);
    const sent: { rev: number }[] = [];
    sessions.open(session, sent, (message) => sent.push(message as { rev: number }));
    expect(revs(sent)).toEqual([2, 3]);
  });

  it('delivered is the rev of the last event it was sent: it does not move while events are only kept', () => {
    const sessions = new Sessions();
    const { session } = joined(sessions, { name: 'ada' });
    sessions.tell(session.traveler, [event(7)], 200);
    expect(session.delivered).toBe(0);
    sessions.open(session, sessions, () => {});
    expect(session.delivered).toBe(7);
    sessions.tell(session.traveler, [event(9)], 200);
    expect(session.delivered).toBe(9);
  });

  it('a traveler of no session here is told nothing, and nothing breaks', () => {
    expect(() => new Sessions().tell({ name: 'nobody' }, [event(1)], 200)).not.toThrow();
  });
});
