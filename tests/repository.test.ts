import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));

/** The lines `git` prints for one read-only call, made at the root of this checkout. */
function git(...args: string[]): string[] {
  return spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout.split('\n').filter((line) => line !== '');
}

describe('the repository, after the prototype was removed', () => {
  it('tracks no file under packages/', () => {
    expect(git('ls-files', 'packages')).toEqual([]);
  });

  it('tracks the v0 workspace, so an empty list is not git failing to answer', () => {
    expect(git('ls-files', 'modules/text/main.ts')).toEqual(['modules/text/main.ts']);
  });

  it('keeps the tag poc-reference', () => {
    expect(git('tag', '-l', 'poc-reference')).toEqual(['poc-reference']);
  });
});

describe('the v0 workspace', () => {
  it('type-checks', () => {
    const tsc = spawnSync(fileURLToPath(new URL('../node_modules/.bin/tsc', import.meta.url)), ['-p', 'tsconfig.json'], { cwd: root, encoding: 'utf8' });
    expect(tsc.stdout).toBe('');
    expect(tsc.status).toBe(0);
  }, 120_000);
});
