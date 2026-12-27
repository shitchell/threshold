import { describe, expect, it } from 'vitest';
import { match } from './match';

describe('a typed line against the commands possible now', () => {
  it('a choice whose slot says only how many there are is taken as it was typed', () => {
    expect(match('pick Coin-3', [{ name: 'pick', label: 'pick', slots: [{ slot: 'choice', count: 40 }] }])).toEqual({ name: 'pick', choice: 'Coin-3' });
  });

  it('a choice that its slot lists is taken by its id, whatever the case, and one it does not list is refused', () => {
    const pick = { name: 'pick', label: 'pick', slots: [{ slot: 'choice' as const, options: [{ id: 'Left' }, { id: 'Right' }] }] };
    expect(match('pick right', [pick])).toEqual({ name: 'pick', choice: 'Right' });
    expect(match('pick middle', [pick])).toEqual({ refused: 'pick has no choice "middle", only Left, Right' });
  });
});
