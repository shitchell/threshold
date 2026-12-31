import { describe, expect, it } from 'vitest';
import bounded from './kinds/bounded';
import count from './kinds/count';

const hearts = { ceiling: 3, decimals: 9 };

describe('a number read from a metric holds no float noise', () => {
  it('after one hit on three hearts health reads 2, and as the arithmetic left it where no decimals are given', () => {
    const stored = bounded.add(bounded.start, -1, hearts);
    expect(bounded.read(stored, hearts)).toBe(2);
    expect(bounded.read(stored, { ceiling: 3 })).toBe(1.9999999999999998);
  });

  it('three payments of 0.1 into a score read 0.3, and as the arithmetic left them where no decimals are given', () => {
    const paid = [0.1, 0.1, 0.1].reduce((stored, by) => count.add(stored, by, { fraction: true }) as number, 0);
    expect(count.read(paid, { fraction: true, decimals: 9 })).toBe(0.3);
    expect(count.read(paid, { fraction: true })).toBe(0.30000000000000004);
  });

  it('a health of 1e-12 reads above zero, and one below full never reads full', () => {
    const sliver = { ceiling: 1e-4, decimals: 9 };
    const low = bounded.set(1e-12, sliver) as number;
    expect(low).toBeGreaterThan(0);
    expect(bounded.read(low, sliver)).toBeGreaterThan(0);
    const high = bounded.set(1e-4 - 1e-12, sliver) as number;
    expect(high).toBeLessThan(100);
    expect(bounded.read(high, sliver)).toBeLessThan(1e-4);
  });

  it('what is on a bound reads the bound', () => {
    expect(bounded.read(0, hearts)).toBe(0);
    expect(bounded.read(100, hearts)).toBe(3);
  });
});
