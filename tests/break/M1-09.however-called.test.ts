import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Break, M1-09: the verdict of `threshold check` must not depend on where it is called, on the order Games are named
 * in, or on what else is named beside a Game.
 */

const root = fileURLToPath(new URL('../..', import.meta.url));

/** One real call of `threshold check`, made in the folder given: its exit code and every line it printed. */
function check(cwd: string, ...args: string[]): { code: number | null; lines: string[] } {
  const reply = spawnSync(join(root, 'bin/threshold'), ['check', ...args], { cwd, encoding: 'utf8' });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

describe('threshold check with no Game named, called in a folder outside the tree', () => {
  const [here, elsewhere] = [check(root), check(tmpdir())];

  it('prints what it prints at the root of the tree', () => {
    expect(elsewhere.lines).toEqual(here.lines);
  });

  it('checks the Games, and refuses none', () => {
    expect(elsewhere.lines.at(-1)).toMatch(/^[1-9]\d* accepted · 0 refused$/);
  });

  it('exits 0', () => {
    expect(elsewhere.code).toBe(0);
  });
});

describe('threshold check, given paths read from the folder it is called in', () => {
  const reply = check(join(root, 'tests/fixtures/refused'), 'core-unwritten/no-vitality', 'not-built/uses-deck');

  it('refuses each with the code of its folder', () => {
    expect(reply.lines[0]).toContain('no-vitality · REFUSED core-unwritten · ');
    expect(reply.lines[1]).toContain('uses-deck · REFUSED not-built · ');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});

describe('threshold check, given a variant before its base', () => {
  // With every answer asked for in writing, a Game's line counts what it left to its spine: trivia all six,
  // trivia-hearts one fewer, because it wrote vitality. A variant that changed its base would make the two alike.
  const strict = ['--set', 'requireWrittenCore=true'];
  const variantFirst = check(root, 'trivia-hearts', 'trivia', ...strict);
  const baseFirst = check(root, 'trivia', 'trivia-hearts', ...strict);

  /** How many reasons a Game's line says there are beyond its first. */
  const more = (reply: { lines: string[] }, id: string): number =>
    Number(/\+(\d+) more reason/.exec(reply.lines.find((line) => line.startsWith(`${id} · `)) ?? '')?.[1]);

  it('prints the variant first, each refused for what it left unwritten', () => {
    expect(variantFirst.lines[0]).toContain('trivia-hearts · REFUSED core-unwritten · ');
    expect(variantFirst.lines[1]).toContain('trivia · REFUSED core-unwritten · ');
  });

  it('gives each Game the line it gets with the base first', () => {
    expect(variantFirst.lines.slice(0, 2)).toEqual(baseFirst.lines.slice(0, 2).reverse());
  });

  it('leaves the base with one answer more to write than its variant', () => {
    const [base, variant] = [more(variantFirst, 'trivia'), more(variantFirst, 'trivia-hearts')];
    expect(variant).toBeGreaterThan(0);
    expect(base).toBe(variant + 1);
  });
});

describe('threshold check, given a Game that does not load between two that do', () => {
  const reply = check(root, 'trivia', 'tests/fixtures/refused/no-spine/bare', 'hub');

  it('keeps the verdict of each', () => {
    expect(reply.lines[0]).toContain('trivia · ACCEPTED · ');
    expect(reply.lines[1]).toContain('bare · REFUSED no-spine · ');
    expect(reply.lines[2]).toContain('hub · ACCEPTED · ');
  });

  it('counts two accepted and one refused', () => {
    expect(reply.lines.at(-1)).toContain('2 accepted · 1 refused');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});
