import { describe, expect, it } from 'vitest';
import { travelerId } from '../../shared/ids';
import type { Applying, EffectType } from './apply';
import add from './effects/add';
import ask from './effects/ask';
import cue from './effects/cue';
import mark from './effects/mark';
import onceEach from './effects/onceEach';
import place from './effects/place';
import remove from './effects/remove';
import say from './effects/say';
import set from './effects/set';

/** A Room that holds no thing, as an effect is applied on it. */
const empty = {
  thing: () => undefined,
  metrics: { add: () => ({ outcome: 'not-applicable', reason: 'no-such-thing' }), set: () => ({ outcome: 'not-applicable', reason: 'no-such-thing' }) },
  held: {},
  cues: {},
  names: { who: '', target: '' },
} as unknown as Applying;

const bo = travelerId('bo');

const effects: [string, EffectType, Record<string, unknown>, string][] = [
  ['add', add, { to: bo, metric: 'score', by: 1 }, 'who'],
  ['set', set, { to: bo, metric: 'score', value: 1 }, 'who'],
  ['ask', ask, { who: bo, question: { say: ['Jump?'], yes: [] } }, 'who'],
  ['cue', cue, { name: 'chime', at: bo }, 'at'],
  ['mark', mark, { target: bo, visual: 'splat' }, 'target'],
  ['onceEach', onceEach, { who: bo, effects: [] }, 'who'],
  ['place', place, { thing: bo, at: 'porch' }, 'thing'],
  ['remove', remove, { thing: bo }, 'thing'],
  ['say', say, { text: 'hello', to: bo }, 'to'],
];

describe('an effect on the thing of a traveler who is not in the Room', () => {
  it.each(effects)('%s is not applicable, and its record names them as they are called: the id of their thing is in no line', (name, effect, given, key) => {
    const { outcome, data } = effect({ effect: name, ...given }, empty);

    expect(outcome).toBe('not-applicable');
    expect(data[key]).toBe('bo');
  });

  it('names a thing that is no traveler by its id, as before: there is no name to give', () => {
    expect(remove({ effect: 'remove', thing: 'dust' }, empty).data.thing).toBe('dust');
  });
});

describe('a line said to a thing that is in the Room and is no traveler', () => {
  it('is not applicable, and is for nobody — the traveler who is called as that thing is named is not told it', () => {
    const beside = { ...empty, thing: () => ({ id: 'A', kind: 'card', name: 'Bee' }) } as unknown as Applying;

    const record = say({ effect: 'say', text: 'psst', to: 'A' }, beside);

    expect(record).toMatchObject({ outcome: 'not-applicable', reason: 'not-a-traveler', data: { to: 'Bee' } });
    expect(record).not.toHaveProperty('only');
  });

  it('is said to a traveler who is there, and to them alone', () => {
    const beside = { ...empty, thing: () => ({ id: bo, kind: 'traveler', name: 'bo' }) } as unknown as Applying;

    expect(say({ effect: 'say', text: 'psst', to: bo }, beside)).toMatchObject({ outcome: 'applied', data: { text: 'psst' }, only: 'bo' });
  });
});
