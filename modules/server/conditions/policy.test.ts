import { describe, expect, it } from 'vitest';
import { ConfigError, configure } from '../config';
import { node } from '../node';
import { acts } from './policy';

const realm = (policy?: string) => {
  const at = node({ id: 'realm', type: 'realm' });
  if (policy !== undefined) at.state.set('conditions.poisoned', policy);
  return node({ id: 'room', type: 'room' }, at);
};
const game = (conditions?: Record<string, unknown>) => ({ def: { conditions } });

describe('the one policy chain: whether a condition acts in a Game', () => {
  it("the Game's declaration decides first: true and options honour it, false refuses it whatever the Realm says", () => {
    expect(acts(game({ poisoned: true }), realm(), 'poisoned')).toEqual({});
    expect(acts(game({ poisoned: { endsOn: 'rest' } }), realm('off'), 'poisoned')).toEqual({ endsOn: 'rest' });
    expect(acts(game({ poisoned: false }), realm('on'), 'poisoned')).toBeUndefined();
  });

  it("where the Game says nothing the Realm's conditions.<id> decides, and with neither it is dormant", () => {
    expect(acts(game(), realm('on'), 'poisoned')).toEqual({});
    expect(acts(game({ burning: true }), realm('on'), 'poisoned')).toEqual({});
    expect(acts(game(), realm('off'), 'poisoned')).toBeUndefined();
    expect(acts(game(), realm(), 'poisoned')).toBeUndefined();
    expect(acts(game(), realm('on'), 'burning')).toBeUndefined();
  });

  it('a name that every object answers and the Game does not hold is no condition of it: __proto__ is not honoured', () => {
    expect(acts(game({}), realm(), '__proto__')).toBeUndefined();
    expect(acts(game({ poisoned: true }), realm('on'), '__proto__')).toBeUndefined();
  });
});

describe('the family of settings conditions.<id>', () => {
  it('takes on or off for any id, and is read as it was written', () => {
    expect((configure({ settings: { 'conditions.poisoned': 'on' } }) as Record<string, unknown>)['conditions.poisoned']).toBe('on');
    expect((configure({ settings: { 'conditions.burning': 'off' } }) as Record<string, unknown>)['conditions.burning']).toBe('off');
  });

  it('refuses any other value, and a name with no id', () => {
    expect(() => configure({ settings: { 'conditions.poisoned': 'maybe' } })).toThrow(ConfigError);
    expect(() => configure({ settings: { 'conditions.poisoned': true } })).toThrow(/can only be: on, off/);
    expect(() => configure({ settings: { 'conditions.': 'on' } })).toThrow(/no such setting/);
  });
});
