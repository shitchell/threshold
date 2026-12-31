import { describe, expect, it } from 'vitest';
import budget from './kinds/budget';
import count from './kinds/count';
import flag from './kinds/flag';
import length from './kinds/length';
import { kinds } from './kinds';
import { faults } from './sheet';

describe('the kinds, each one module found by its file', () => {
  it('are the five of ARCHITECTURE.md 4.5', () => {
    expect([...kinds.keys()].sort()).toEqual(['bounded', 'budget', 'count', 'flag', 'length']);
  });
});

describe('count: a whole number', () => {
  it('adds and sets', () => {
    expect(count.add(2, 3, {})).toBe(5);
    expect(count.add(2, -5, {})).toBe(-3);
    expect(count.set(7, {})).toBe(7);
  });

  it('keeps a fraction as it is, added or set and clamped like any amount, where the write says it takes one — the built-in score where scoreFraction is kept', () => {
    expect(count.add(3, 3.5, { fraction: true })).toBe(6.5);
    expect(count.add(6.5, -0.5, { fraction: true })).toBe(6);
    expect(count.set(1.5, { fraction: true })).toBe(1.5);
    expect(count.add(9, 1.5, { fraction: true, range: [0, 10] })).toBe(10);
  });

  it('takes no fraction where the write says nothing of one — a count a Game declares, and score where scoreFraction is refused — and nothing that is no number', () => {
    expect(count.add(2, 0.5, {})).toEqual({ failed: 'not-whole' });
    expect(count.set(1.5, {})).toEqual({ failed: 'not-whole' });
    expect(count.set(true, {})).toEqual({ failed: 'wrong-type' });
    expect(count.set(Infinity, {})).toEqual({ failed: 'wrong-type' });
  });

  it('is clamped to the range its declaration gives', () => {
    expect(count.add(9, 5, { range: [0, 10] })).toBe(10);
    expect(count.add(1, -5, { range: [0, 10] })).toBe(0);
    expect(count.set(40, { range: [0, 10] })).toBe(10);
  });

  it('says why a declaration is no count', () => {
    expect(count.check({})).toBeUndefined();
    expect(count.check({ start: 2 })).toBeUndefined();
    expect(count.check({ start: 0.5 })).toContain('whole');
    expect(count.check({ start: true })).toContain('number');
  });
});

describe('budget: a count that cannot go below zero', () => {
  it('takes no fraction, whatever the write says of one', () => {
    expect(budget.add(3, -0.5, { fraction: true })).toEqual({ failed: 'not-whole' });
    expect(budget.set(1.5, { fraction: true })).toEqual({ failed: 'not-whole' });
  });

  it('a spend from an empty budget fails', () => {
    expect(budget.add(0, -1, {})).toEqual({ failed: 'empty-budget' });
    expect(budget.add(2, -3, {})).toEqual({ failed: 'empty-budget' });
    expect(budget.set(-1, {})).toEqual({ failed: 'empty-budget' });
  });

  it('a spend it holds is taken, to zero and no further; a range never turns a spend it does not hold into zero', () => {
    expect(budget.add(1, -1, {})).toBe(0);
    expect(budget.add(3, 2, {})).toBe(5);
    expect(budget.add(3, 9, { range: [0, 5] })).toBe(5);
    expect(budget.add(1, -2, { range: [0, 5] })).toEqual({ failed: 'empty-budget' });
  });

  it('says why a declaration is no budget', () => {
    expect(budget.check({ start: 3 })).toBeUndefined();
    expect(budget.check({ start: -1 })).toContain('below zero');
  });
});

describe('flag: yes or no', () => {
  it('is set to yes or no and to nothing else, and has no add', () => {
    expect(flag.set(true)).toBe(true);
    expect(flag.set(1)).toEqual({ failed: 'wrong-type' });
    expect('add' in flag).toBe(false);
  });

  it('says why a declaration is no flag', () => {
    expect(flag.check({ start: false })).toBeUndefined();
    expect(flag.check({ start: 0 })).toContain('yes or no');
    expect(flag.check({ range: [0, 1] })).toContain('range');
  });
});

describe('length: metres', () => {
  it('adds and sets a fraction, and says what it measures', () => {
    expect(length.add(1.5, 0.3, {})).toBeCloseTo(1.8, 9);
    expect(length.set(1.8, {})).toBe(1.8);
    expect(length.set('1.8m', {})).toEqual({ failed: 'wrong-type' });
    expect(length.shown(1.8, {})).toEqual({ value: 1.8, unit: 'length' });
  });
});

describe('faults: why a Game\'s metrics cannot be declared', () => {
  it('finds none in metrics that int(), budget() and flag() made', () => {
    expect(faults({ guesses: { kind: 'budget', opts: { start: 3 } }, ready: { kind: 'flag', opts: {} }, gold: { kind: 'count', opts: { scope: 'shared', range: [0, 99] } } })).toEqual([]);
    expect(faults()).toEqual([]);
  });

  it('names each metric that cannot be: a built-in\'s name, a kind there is none of, options its kind does not take', () => {
    const found = faults({
      health: { kind: 'count', opts: {} },
      height: { kind: 'count', opts: {} },
      mood: { kind: 'colour', opts: {} },
      ready: { kind: 'flag', opts: { start: 1 } },
      purse: { kind: 'budget', opts: { start: -2 } },
      steps: { kind: 'count', opts: { range: [5, 1] } },
    });
    expect(found.map((fault) => fault.split(':')[0])).toEqual(['metrics.health', 'metrics.height', 'metrics.mood', 'metrics.ready', 'metrics.purse', 'metrics.steps']);
    expect(found[0]).toContain('built in');
    expect(found[2]).toContain('no kind of metric called colour');
    expect(found[5]).toContain('the lower first');
  });
});
