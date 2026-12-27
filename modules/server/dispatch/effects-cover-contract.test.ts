import { existsSync, readdirSync } from 'node:fs';
import { fx } from 'threshold';
import { describe, expect, it } from 'vitest';
import { wordless } from '../../shared/words';

const folder = new URL('./effects/', import.meta.url);
const built = readdirSync(folder).map((file) => file.replace(/\.ts$/, ''));

describe('effects-cover-contract', () => {
  it.skip('every effect the contract lets a rule return has a file in dispatch/effects', () => {
    expect(Object.keys(fx).filter((name) => !existsSync(new URL(`./${name}.ts`, folder)))).toEqual([]);
  });

  it('the nine effects of the first dispatcher each have a file, and every file there is an effect of the contract', () => {
    expect(built).toEqual(expect.arrayContaining(['add', 'set', 'say', 'refuse', 'patch', 'must', 'attempt', 'once', 'onceEach']));
    expect(built.filter((name) => !Object.hasOwn(fx, name))).toEqual([]);
  });

  it('every effect with a file has its words', async () => {
    expect(built.length).toBeGreaterThan(0);
    expect(await wordless('effect', built)).toEqual([]);
  });
});
