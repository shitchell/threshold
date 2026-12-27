import { describe, expect, it } from 'vitest';
import { manualClock } from './clock';

describe('the manual clock', () => {
  it('runs the timers that fall due in an advance, in the order they fall due, and no other', () => {
    const clock = manualClock();
    const ran: string[] = [];
    clock.after(30_000, () => ran.push('30s'));
    clock.after(10_000, () => ran.push('10s'));
    clock.after(20_000, () => ran.push('20s'));
    clock.advance(25_000);
    expect(ran).toEqual(['10s', '20s']);
    expect(clock.now()).toBe(25_000);
    clock.advance(5_000);
    expect(ran).toEqual(['10s', '20s', '30s']);
  });

  it('runs two timers due at the same moment in the order they were set', () => {
    const clock = manualClock();
    const ran: string[] = [];
    clock.after(1_000, () => ran.push('first'));
    clock.after(1_000, () => ran.push('second'));
    clock.advance(1_000);
    expect(ran).toEqual(['first', 'second']);
  });

  it('runs a timer that a timer set, when it too falls due in the same advance, at its own time', () => {
    const clock = manualClock();
    const ran: number[] = [];
    clock.after(10_000, () => clock.after(5_000, () => ran.push(clock.now())));
    clock.advance(20_000);
    expect(ran).toEqual([15_000]);
  });

  it('never runs a timer that was taken back, and runs nothing while time stands still', () => {
    const clock = manualClock();
    const ran: string[] = [];
    const takeBack = clock.after(1_000, () => ran.push('taken back'));
    clock.after(1_000, () => ran.push('kept'));
    takeBack();
    expect(ran).toEqual([]);
    clock.advance(1_000);
    expect(ran).toEqual(['kept']);
  });
});
