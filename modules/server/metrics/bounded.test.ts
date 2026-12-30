import { expect, test } from 'vitest';
import bounded from './kinds/bounded';

test('zero means zero', () => {
  let v = 100                                                            // stored health, full
  for (let i = 0; i < 12; i++) v = bounded.add(v, -1, { ceiling: 12 })   // twelve one-point hits on twelve points
  expect(v).toBe(0)                                                      // toBe, never toBeCloseTo
  expect(bounded.add(100, -0.3, { ceiling: 1 })).toBeCloseTo(70, 9)      // a fraction is real: not 100, not 0
})

test('above zero is not zero: eleven hits on twelve points leave one point, and a sliver the snap does not reach stays', () => {
  let v = 100
  for (let i = 0; i < 11; i++) v = bounded.add(v, -1, { ceiling: 12 })
  expect(v).toBeGreaterThan(0)
  expect(v).toBeCloseTo(100 / 12, 9)
  expect(bounded.add(100, -0.999999, { ceiling: 1 })).toBeGreaterThan(0)  // one part in a million of the range is real
  expect(bounded.add(100, -0.000001, { ceiling: 1 })).toBeLessThan(100)
})

test('three one-heart hits on three hearts leave exactly zero, and a fourth takes nothing more', () => {
  let v = 100
  for (let i = 0; i < 3; i++) v = bounded.add(v, -1, { ceiling: 3 })
  expect(v).toBe(0)
  expect(bounded.add(v, -1, { ceiling: 3 })).toBe(0)
})

test('a heal past full stops at full, and a value is set in the Game\'s own units', () => {
  expect(bounded.add(90, 50, {})).toBe(100)
  expect(bounded.set(2, { ceiling: 4 })).toBe(50)
  expect(bounded.set(7, { ceiling: 4 })).toBe(100)
  expect(bounded.set('2', { ceiling: 4 })).toEqual({ failed: 'wrong-type' })
})

test('the stored value is read in the Game\'s units: full is the ceiling, and where no ceiling is written, 100', () => {
  expect(bounded.read(100, { ceiling: 3 })).toBe(3)
  expect(bounded.read(50, {})).toBe(50)
  expect(bounded.read(bounded.add(100, -1, { ceiling: 3 }), { ceiling: 3 })).toBeCloseTo(2, 9)
  expect(bounded.shown(50, { ceiling: 4 })).toEqual({ value: 2, of: 4 })
})
