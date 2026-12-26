import { describe, expect, it } from 'vitest';
import { double } from './double';

describe('double', () => {
  it('doubles a number', () => {
    expect(double(4)).toBe(8);
  });

  it('keeps zero at zero', () => {
    expect(double(0)).toBe(0);
  });
});

// What `bite` must refuse to record: this test never calls `double`, so no break of `double` turns it red.
it('cannot fail when double is broken', () => {
  expect(1 + 1).toBe(2);
});
