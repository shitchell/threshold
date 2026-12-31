import { describe, expect, it } from 'vitest';
import { say, type Viewer } from '../../shared/words';
import { registry } from './registry';
import { sheet, type Declares } from './sheet';
import { lines } from './status';

const metric: Viewer = { units: 'metric', name: 'ada' };
const imperial: Viewer = { units: 'imperial', name: 'bo' };

/** A sheet of a Game written here, whose Room is kept forever, so that its health is the traveler's real one: its metrics, its vitality and its hud. */
const sheetOf = (def: Declares['def']) => sheet({ id: 'fixture', def, keep: 'forever' }, registry());
const printed = (block: unknown, viewer = metric) => say('block', 'status', block, viewer);

describe('the status block prints one line per HUD module, in the viewer\'s units', () => {
  it('a length is shown in metres to one viewer and in feet and inches to another', async () => {
    const block = { kind: 'status', lines: [{ name: 'height', value: 1.8, unit: 'length' }] };
    expect(await printed(block)).toEqual(['height 1.8 m']);
    expect(await printed(block, imperial)).toEqual(['height 5 ft 11 in']);
  });

  it('a count, a budget and a flag are a name and a value, each on a line of its own', async () => {
    const block = { kind: 'status', lines: [{ name: 'guesses', value: 1 }, { name: 'ready', value: false }] };
    expect(await printed(block)).toEqual(['guesses 1', 'ready false']);
  });

  it('health is shown out of its ceiling, rounded as displayDecimals says, and never as zero while it is above zero', async () => {
    const health = (value: number, of: number, decimals: number) => printed({ kind: 'status', lines: [{ name: 'health', value, of, decimals }] });
    expect(await health(80, 100, 0)).toEqual(['health 80/100']);
    expect(await health(2.0000000000000004, 3, 0)).toEqual(['health 2/3']);
    expect(await health(0.7, 1, 0)).toEqual(['health 1/1']);
    expect(await health(0.3, 1, 0)).toEqual(['health 0.3/1']);
    expect(await health(0.004, 1, 0)).toEqual(['health 0.004/1']);
    expect(await health(1.25, 3, 2)).toEqual(['health 1.25/3']);
    expect(await health(0, 3, 0)).toEqual(['health 0/3']);
  });

  it('steps shows health in that many equal steps, and lost names a lost step', async () => {
    const stepped = { kind: 'status', lines: [{ name: 'health', value: 60, of: 100, decimals: 0, steps: 5 }] };
    expect(await printed(stepped)).toEqual(['health 3 of 5']);
    const wounds = { kind: 'status', lines: [{ name: 'health', value: 60, of: 100, decimals: 0, steps: 5, lost: 'wound' }] };
    expect(await printed(wounds)).toEqual(['wounds 2 of 5']);
    const sliver = { kind: 'status', lines: [{ name: 'health', value: 1, of: 100, decimals: 0, steps: 5 }] };
    expect(await printed(sliver)).toEqual(['health 1 of 5']);
  });
});

describe('the lines of a status block are the Game\'s HUD modules, each with its options applied', () => {
  const def = { core: { vitality: 'health' }, metrics: { guesses: { kind: 'budget', opts: { start: 3 } }, ready: { kind: 'flag', opts: {} } } };
  const row = { id: 'ada', kind: 'traveler', name: 'ada', values: { guesses: 2, ready: true } };
  const carried = { health: 60 };

  it('with no hud, health and each declared metric', () => {
    expect(lines(sheetOf(def), row, carried, 0)).toEqual([
      { name: 'health', value: 60, of: 100, decimals: 0 },
      { name: 'guesses', value: 2 },
      { name: 'ready', value: true },
    ]);
  });

  it('false omits a module, a string is its named style, and an object its options', () => {
    const sheeted = sheetOf({ ...def, hud: { guesses: false, ready: 'lamp', health: { steps: 5, lost: 'wound' } } });
    expect(lines(sheeted, row, carried, 0)).toEqual([
      { name: 'health', value: 60, of: 100, decimals: 0, steps: 5, lost: 'wound' },
      { name: 'ready', value: true, style: 'lamp' },
    ]);
  });

  it('score is a line once something has written it, and a seat that holds nothing has no line', () => {
    expect(lines(sheetOf({}), { ...row, values: { score: 2 } }, {}, 0)).toEqual([{ name: 'score', value: 2 }]);
    expect(lines(sheetOf({}), { ...row, values: {} }, {}, 0)).toEqual([]);
  });
});

describe('the health style hearts, and the conditions a traveler carries', () => {
  it('hearts draws a heart for each whole unit of the scale, a full one for each that holds anything, before the numbers', async () => {
    const hearts = (value: number, of: number) => printed({ kind: 'status', lines: [{ name: 'health', value, of, decimals: 0, style: 'hearts' }] });
    expect(await hearts(3, 3)).toEqual(['health ♥♥♥ 3/3']);
    expect(await hearts(2, 3)).toEqual(['health ♥♥♡ 2/3']);
    expect(await hearts(1.2, 3)).toEqual(['health ♥♥♡ 1/3']);
    expect(await hearts(0, 3)).toEqual(['health ♡♡♡ 0/3']);
  });

  it('a scale that is no whole number of at most twenty hearts is shown in numbers alone', async () => {
    const hearts = (value: number, of: number) => printed({ kind: 'status', lines: [{ name: 'health', value, of, decimals: 0, style: 'hearts' }] });
    expect(await hearts(80, 100)).toEqual(['health 80/100']);
    expect(await hearts(1, 2.5)).toEqual(['health 1/2.5']);
  });

  it('each condition is a line of its own: the ticks left where it acts and counts any, its name alone where it counts none, and that it is dormant here', async () => {
    const held = [{ name: 'poisoned', acts: true, left: 3 }, { name: 'burning', acts: true, left: 1 }, { name: 'cursed', acts: true }, { name: 'chilled', acts: false, left: 2 }];
    expect(await printed({ kind: 'status', lines: [{ name: 'guesses', value: 1 }, { name: 'conditions', value: true, held }] })).toEqual(['guesses 1', 'poisoned · 3 ticks left', 'burning · 1 tick left', 'cursed', 'chilled · dormant here']);
  });
});
