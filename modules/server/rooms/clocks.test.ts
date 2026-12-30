import { describe, expect, it } from 'vitest';
import { manualClock } from '../clock';
import type { Raised } from '../spines';
import { clocks } from './clocks';

function made() {
  const clock = manualClock();
  const raised: Raised[] = [];
  return { clock, raised, room: clocks(clock, (each) => void raised.push(each)) };
}

describe("a Room's clocks: timers that raise actions", () => {
  it('raises its action when it runs out, once, and not before', () => {
    const { clock, raised, room } = made();
    room.start('step', 20_000, { name: 'timeout' });
    clock.advance(19_999);
    expect(raised).toEqual([]);
    expect(room.left('step')).toBe(1);
    clock.advance(1);
    expect(raised).toEqual([{ name: 'timeout' }]);
    expect(room.left('step')).toBeUndefined();
    clock.advance(60_000);
    expect(raised).toHaveLength(1);
  });

  it('starts late by the allowance, and until it has started all of its time is left', () => {
    const { clock, raised, room } = made();
    room.start('step', 20_000, { name: 'timeout' }, 10_000);
    clock.advance(9_000);
    expect(room.left('step')).toBe(20_000);
    clock.advance(6_000);
    expect(room.left('step')).toBe(15_000);
    clock.advance(14_999);
    expect(raised).toEqual([]);
    clock.advance(1);
    expect(raised).toEqual([{ name: 'timeout' }]);
  });

  it('a clock that is stopped raises nothing, and one that is started again runs from then', () => {
    const { clock, raised, room } = made();
    room.start('turn', 5_000, { name: 'pass' });
    room.start('step', 5_000, { name: 'timeout' });
    room.stop('turn');
    clock.advance(3_000);
    room.start('step', 5_000, { name: 'late' });
    clock.advance(4_999);
    expect(raised).toEqual([]);
    clock.advance(1);
    expect(raised).toEqual([{ name: 'late' }]);
  });

  it('cleared, none of them raises', () => {
    const { clock, raised, room } = made();
    room.start('a', 1_000, { name: 'one' });
    room.start('b', 2_000, { name: 'two' });
    room.clear();
    clock.advance(10_000);
    expect(raised).toEqual([]);
    expect(room.left('a')).toBeUndefined();
  });
});
