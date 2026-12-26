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
