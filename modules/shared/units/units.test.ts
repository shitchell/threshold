import { expect, it } from 'vitest';
import { format, parse } from './index';

it("'10min' is 600 seconds", () => {
  expect(parse('10min')).toEqual({ dimension: 'time', value: 600 });
});

it('every unit the contract writes parses to its metric number', () => {
  expect(parse('20s')).toEqual({ dimension: 'time', value: 20 });
  expect(parse('1h')).toEqual({ dimension: 'time', value: 3600 });
  expect(parse('1d')).toEqual({ dimension: 'time', value: 86400 });
  expect(parse('25kg')).toEqual({ dimension: 'mass', value: 25 });
  expect(parse('40L')).toEqual({ dimension: 'volume', value: 40 });
  expect(parse('1000m')).toEqual({ dimension: 'length', value: 1000 });
  expect(parse('1.5m')).toEqual({ dimension: 'length', value: 1.5 });
});

it('what is not a number and then a unit is not a quantity', () => {
  for (const text of ['', '10', 'min', '10 min', '10minutes', '10MIN', '40l', '-5s', '1e3m', '1.m', '5s ']) {
    expect(parse(text), text).toBeUndefined();
  }
});

it('1.8 m prints 1.8 m', () => {
  expect(format({ dimension: 'length', value: 1.8 }, 'metric')).toBe('1.8 m');
});

it('for an imperial viewer 1.8 m prints 5 ft 11 in', () => {
  expect(format({ dimension: 'length', value: 1.8 }, 'imperial')).toBe('5 ft 11 in');
});

it('an imperial length leaves out the part that is zero', () => {
  expect(format({ dimension: 'length', value: 1.8288 }, 'imperial')).toBe('6 ft');
  expect(format({ dimension: 'length', value: 0.2 }, 'imperial')).toBe('8 in');
  expect(format({ dimension: 'length', value: 0 }, 'imperial')).toBe('0 in');
});

it('a mass and a volume print in the viewer’s units, to two decimals at most', () => {
  expect(format({ dimension: 'mass', value: 25 }, 'metric')).toBe('25 kg');
  expect(format({ dimension: 'mass', value: 25 }, 'imperial')).toBe('55.12 lb');
  expect(format({ dimension: 'volume', value: 40 }, 'metric')).toBe('40 L');
  expect(format({ dimension: 'volume', value: 40 }, 'imperial')).toBe('10.57 gal');
  expect(format({ dimension: 'length', value: 1.756 }, 'metric')).toBe('1.76 m');
});

it('a duration prints the same for both, in the units it is written in', () => {
  for (const system of ['metric', 'imperial'] as const) {
    expect(format({ dimension: 'time', value: 14 }, system)).toBe('14s');
    expect(format({ dimension: 'time', value: 600 }, system)).toBe('10min');
    expect(format({ dimension: 'time', value: 90 }, system)).toBe('1min 30s');
    expect(format({ dimension: 'time', value: 93784.5 }, system)).toBe('1d 2h 3min 4.5s');
    expect(format({ dimension: 'time', value: 59.999 }, system)).toBe('1min');
    expect(format({ dimension: 'time', value: 0 }, system)).toBe('0s');
  }
});

it('what a duration prints parses back to the same seconds', () => {
  for (const seconds of [14, 600, 3600, 86400]) {
    expect(parse(format({ dimension: 'time', value: seconds }, 'metric'))).toEqual({ dimension: 'time', value: seconds });
  }
});

it('an amount above zero never prints as zero', () => {
  expect(format({ dimension: 'length', value: 0.004 }, 'metric')).toBe('0.004 m');
  expect(format({ dimension: 'length', value: 0.004 }, 'imperial')).toBe('0.16 in');
  expect(format({ dimension: 'mass', value: 0.001 }, 'imperial')).toBe('0.002 lb');
  expect(format({ dimension: 'time', value: 0.001 }, 'metric')).toBe('0.001s');
});

it('an amount below zero prints as its size with a minus before it', () => {
  expect(format({ dimension: 'length', value: -0.3 }, 'metric')).toBe('-0.3 m');
  expect(format({ dimension: 'length', value: -1.8 }, 'imperial')).toBe('-5 ft 11 in');
  expect(format({ dimension: 'time', value: -90 }, 'metric')).toBe('-1min 30s');
});
