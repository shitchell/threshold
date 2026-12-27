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
