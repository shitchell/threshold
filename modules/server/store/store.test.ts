import { describe, expect, it } from 'vitest';
import { openStore } from './index';

describe('the in-memory store', () => {
  it('keeps everything a transaction wrote, once it has run', async () => {
    const store = await openStore('memory');
    store.transaction((tx) => {
      tx.set('room/KQXZ', { game: 'poke' });
      tx.set('traveler/ada', 'KQXZ');
    });
    expect(store.get('room/KQXZ')).toEqual({ game: 'poke' });
    expect(store.get('traveler/ada')).toBe('KQXZ');
  });

  it('keeps nothing of a transaction that throws: neither what it wrote nor what it deleted', async () => {
    const store = await openStore('memory');
    store.transaction((tx) => tx.set('traveler/ada', 'KQXZ'));
    expect(() =>
      store.transaction((tx) => {
        tx.set('room/KQXZ', { game: 'poke' });
        tx.delete('traveler/ada');
        throw new Error('the unit failed');
      }),
    ).toThrow('the unit failed');
    expect(store.get('room/KQXZ')).toBeUndefined();
    expect(store.get('traveler/ada')).toBe('KQXZ');
  });

  it('shows a transaction what it has written and deleted itself, and nobody else until it has run', async () => {
    const store = await openStore('memory');
    store.transaction((tx) => tx.set('a', 1));
    const seen = store.transaction((tx) => {
      tx.set('b', 2);
      tx.delete('a');
      return { inside: [tx.get('a'), tx.get('b')], outside: [store.get('a'), store.get('b')] };
    });
    expect(seen.inside).toEqual([undefined, 2]);
    expect(seen.outside).toEqual([1, undefined]);
    expect([store.get('a'), store.get('b')]).toEqual([undefined, 2]);
  });

  it('lists the keys under a prefix, in order', async () => {
    const store = await openStore('memory');
    store.transaction((tx) => {
      tx.set('room/ZZZZ', 1);
      tx.set('room/AAAA', 2);
      tx.set('traveler/ada', 'AAAA');
    });
    expect(store.keys('room/')).toEqual(['room/AAAA', 'room/ZZZZ']);
  });

  it('two stores opened by one name share nothing', async () => {
    const [one, other] = [await openStore('memory'), await openStore('memory')];
    one.transaction((tx) => tx.set('a', 1));
    expect(other.get('a')).toBeUndefined();
  });

  it('a store with no file is refused by name', async () => {
    await expect(openStore('parchment')).rejects.toThrow(/store parchment/);
  });
});
