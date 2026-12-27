import { describe, expect, it } from 'vitest';
import { seeded } from './random';

const draws = (seed: number) => {
  const random = seeded(seed);
  return Array.from({ length: 200 }, () => random());
};

describe('the seeded generator', () => {
  it('repeats its draws for the same seed', () => {
    expect(draws(7)).toEqual(draws(7));
  });

  it('draws otherwise for another seed', () => {
    expect(draws(8).slice(0, 5)).not.toEqual(draws(7).slice(0, 5));
  });

  it('draws numbers from 0 up to 1, and not one number over and over', () => {
    const drawn = draws(7);
    expect(drawn.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(new Set(drawn).size).toBeGreaterThan(190);
    expect(Math.max(...drawn) - Math.min(...drawn)).toBeGreaterThan(0.9);
  });
});
