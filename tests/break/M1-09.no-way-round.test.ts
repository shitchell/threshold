import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Break, M1-09: ways round the two refusals of the cut's first acceptance line. A text Game that leaves vitality
 * unaddressed, and a Game that has a deck, are refused however the Game came to be so.
 */

const root = fileURLToPath(new URL('../..', import.meta.url));

/** One real call of `threshold check`, made at the root of the tree: its exit code and every line it printed. */
function check(...args: string[]): { code: number | null; lines: string[] } {
  const reply = spawnSync(join(root, 'bin/threshold'), ['check', ...args], { cwd: root, encoding: 'utf8' });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

const fixture = (name: string): string => `tests/break/M1-09/${name}`;
const names = ['vitality-taken-back', 'text-under-rounds', 'unchecked-word', 'pieces-deep', 'deck-inherited'];
const all = check(...names.map(fixture));

/** The one line a fixture got in the call over all of them. */
const line = (name: string): string => all.lines.find((each) => each.startsWith(`${name} · `)) ?? '';

describe('a text Game does not get round writing vitality', () => {
  it('by a variant that takes back the answer its base wrote', () => {
    expect(line('vitality-taken-back')).toContain('vitality-taken-back · REFUSED core-unwritten · vitality');
  });

  it('by standing under rounds, which answers vitality only where it is the one spine', () => {
    expect(line('text-under-rounds')).toContain('text-under-rounds · REFUSED core-unwritten · vitality');
  });

  it('by a word the contract does not have, with the compiler told not to look', () => {
    expect(line('unchecked-word')).toContain('unchecked-word · REFUSED ');
    expect(line('unchecked-word')).toContain('core.vitality');
  });
});

describe('a Game does not get round the refusal of deck()', () => {
  it('by keeping the deck deep inside its state', () => {
    expect(line('pieces-deep')).toContain('pieces-deep · REFUSED not-built · deck()');
    expect(line('pieces-deep')).toContain('the first card Game');
  });

  it('by being a variant of a Game that has one', () => {
    expect(line('deck-inherited')).toContain('deck-inherited · REFUSED not-built · deck()');
    expect(line('deck-inherited')).toContain('the first card Game');
  });
});

describe('threshold check over the five of them', () => {
  it('accepts none', () => {
    expect(all.lines.at(-1)).toContain('0 accepted · 5 refused');
  });

  it('exits 1', () => {
    expect(all.code).toBe(1);
  });
});

describe('threshold check, given a Game with a deck and a board deep in its state', () => {
  const reply = check(fixture('pieces-deep'));

  it('names the board too, and the milestone that builds it', () => {
    const also = reply.lines.find((each) => each.includes('board()')) ?? '';
    expect(also).toContain('not-built');
    expect(also).toContain('M3');
  });

  it('exits 1', () => {
    expect(reply.code).toBe(1);
  });
});
