import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readList } from '../tools/gate/checks';

describe('the acceptance list of M1-P0', () => {
  const entries = readList(readFileSync(new URL('./acceptance/M1-P0.list', import.meta.url), 'utf8'));

  it('holds the four lines the plan prints under the phase', () => {
    expect(entries.map((entry) => entry.line.split(' · ').at(-1))).toEqual(['M1-02', 'M1-03', 'M1-04', 'M1-05']);
  });

  it('names a test under every one of its lines', () => {
    expect(entries.filter((entry) => entry.ids.length === 0).map((entry) => entry.line)).toEqual([]);
  });
});

describe('the acceptance list of M1-P1', () => {
  const entries = readList(readFileSync(new URL('./acceptance/M1-P1.list', import.meta.url), 'utf8'));

  it('holds the five lines the plan prints under the phase', () => {
    expect(entries.map((entry) => entry.line.split(' · ').at(-1))).toEqual(['M1-07', 'M1-08', 'M1-09', 'M1-10', 'M1-11']);
  });

  it('names a test under every one of its lines', () => {
    expect(entries.filter((entry) => entry.ids.length === 0).map((entry) => entry.line)).toEqual([]);
  });
});
