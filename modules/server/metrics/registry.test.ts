import { describe, expect, it } from 'vitest';
import { registry } from './registry';

describe('the registry of metric definitions is append-only', () => {
  it('holds the built-ins from the start: health, height and score', () => {
    expect(registry().all().map(({ id, kind, scope }) => [id, kind, scope])).toEqual([
      ['health', 'bounded', 'realm'],
      ['height', 'length', 'realm'],
      ['score', 'count', 'room'],
    ]);
  });

  it("a Game's own metric is <game>:<name>, owned by its Game; declared again as it was, it is the one held", () => {
    const held = registry();
    const first = held.declare({ game: 'trivia', name: 'guesses', kind: 'budget', scope: 'room' });
    expect(first).toMatchObject({ id: 'trivia:guesses', key: 'trivia:guesses', owner: 'trivia' });
    expect(held.declare({ game: 'trivia', name: 'guesses', kind: 'budget', scope: 'room' })).toBe(first);
    expect(held.all()).toHaveLength(4);
  });

  it('a shared metric is matched by name and kind: two Games that ask for both get one definition, and another kind is another metric', () => {
    const held = registry();
    const one = held.declare({ game: 'vault', name: 'luck', kind: 'count', scope: 'shared' });
    expect(held.declare({ game: 'annex', name: 'luck', kind: 'count', scope: 'shared' })).toBe(one);
    expect(one.owner).toBeUndefined();
    const other = held.declare({ game: 'annex', name: 'luck', kind: 'flag', scope: 'shared' });
    expect(other).not.toBe(one);
    expect(other.key).not.toBe(one.key);
  });

  it('a change of meaning is a new definition that supersedes the old, which is neither changed nor deleted', () => {
    const held = registry();
    const old = held.declare({ game: 'trivia', name: 'guesses', kind: 'budget', scope: 'room' });
    const before = { ...old };
    const next = held.declare({ game: 'trivia', name: 'guesses', kind: 'count', scope: 'game' });
    expect(next).toMatchObject({ id: 'trivia:guesses', kind: 'count', scope: 'game', supersedes: old.key });
    expect(next.key).not.toBe(old.key);
    expect(held.all()).toContain(old);
    expect(old).toEqual(before);
    expect(Object.isFrozen(old)).toBe(true);
    expect(held.find('trivia:guesses')).toBe(next);
    expect(held.all()).toHaveLength(5);
  });

  it('a built-in can only be used: a Game that declares one is refused', () => {
    expect(() => registry().declare({ game: 'trivia', name: 'health', kind: 'count', scope: 'room' })).toThrow(/built in/);
  });
});
