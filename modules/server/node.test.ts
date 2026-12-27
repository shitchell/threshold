import { describe, expect, it } from 'vitest';
import { node, read } from './node';

describe('a node reads shared state up the tree', () => {
  const realm = node({ id: 'lan', type: 'realm', tags: ['locked'] });
  const place = node({ id: 'trivia', type: 'game' }, realm);
  const room = node({ id: 'KQXZ', type: 'room' }, place);
  const other = node({ id: 'ABCD', type: 'room' }, place);
  realm.state.set('grace', '30s');
  realm.state.set('speed', 1);
  place.state.set('speed', 0.5);
  other.state.set('secret', 'mine');

  it('finds at a Room what only its Realm holds', () => {
    expect(read(room, 'grace')).toBe('30s');
  });

  it('takes the nearest value when two nodes above hold one', () => {
    expect(read(room, 'speed')).toBe(0.5);
    expect(read(realm, 'speed')).toBe(1);
  });

  it('never reads down or sideways: a Room does not see its sibling, nor a Realm its Rooms', () => {
    expect(read(room, 'secret')).toBeUndefined();
    expect(read(realm, 'secret')).toBeUndefined();
    expect(read(other, 'secret')).toBe('mine');
  });

  it('gives every node an id, a type and tags', () => {
    expect([realm.id, realm.type, realm.tags]).toEqual(['lan', 'realm', ['locked']]);
    expect(room.tags).toEqual([]);
  });
});
