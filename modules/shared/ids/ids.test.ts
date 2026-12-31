import { expect, it } from 'vitest';
import { effectId, instanceId, joinCode, travelerId, travelerOf, unitId } from './index';

it('two items of one type get apple-1 and apple-2', () => {
  const realm = new Map<string, number>();
  expect(instanceId(realm, 'apple')).toBe('apple-1');
  expect(instanceId(realm, 'apple')).toBe('apple-2');
});

it('each item type, and each Realm, counts from 1', () => {
  const realm = new Map<string, number>();
  instanceId(realm, 'apple');
  expect(instanceId(realm, 'pear')).toBe('pear-1');
  expect(instanceId(new Map(), 'apple')).toBe('apple-1');
});

it('a unit is r41 and its third effect r41.3', () => {
  expect(unitId(41)).toBe('r41');
  expect(effectId(41, 3)).toBe('r41.3');
});

it('a join code is four letters, and the same draw gives the same code', () => {
  const none = new Set<string>();
  expect(joinCode(() => 0, none)).toBe('AAAA');
  expect(joinCode(() => 0.5, none)).toBe('NAAA');
  expect(joinCode(() => 0.5, none)).toBe('NAAA');
  expect(joinCode(() => 0.999999, none)).toBe('ZZZZ');
});

it('a join code in use is not given again', () => {
  const first = joinCode(() => 0, new Set(['AAAA']));
  expect(first).toMatch(/^[A-Z]{4}$/);
  expect(first).not.toBe('AAAA');

  const last = joinCode(() => 0.999999, new Set(['ZZZZ']));
  expect(last).toMatch(/^[A-Z]{4}$/);
  expect(last).not.toBe('ZZZZ');
});

it('says so when every join code is in use', () => {
  expect(() => joinCode(() => 0, { has: () => true })).toThrow(/every join code is in use/);
});

it.each(['ada', 'A', 'troll', '8H', 'a b'])('the id of the thing the traveler %j is, is no name and not the name, and gives the name back', (name) => {
  const id = travelerId(name);

  expect(id).not.toBe(name);
  expect(/\p{Cc}/u.test(id)).toBe(true);
  expect(travelerOf(id)).toBe(name);
});

it.each(['A', 'troll', '8H', '', undefined])('the id %j, as a spine or a Game writes one, is the id of no traveler’s thing', (id) => {
  expect(travelerOf(id)).toBeUndefined();
});
