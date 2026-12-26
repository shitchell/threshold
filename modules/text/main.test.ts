import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const threshold = fileURLToPath(new URL('../../bin/threshold', import.meta.url));

function call(...args: string[]): { code: number | null; lines: string[] } {
  const reply = spawnSync(threshold, args, { encoding: 'utf8' });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

describe('threshold, asked for a subcommand that has no file', () => {
  const reply = call('nope');

  it('exits 2', () => {
    expect(reply.code).toBe(2);
  });

  it('prints one usage line that names the word it was given', () => {
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('usage: threshold');
    expect(reply.lines[0]).toContain('nope');
  });
});

describe('threshold, given no subcommand', () => {
  const reply = call();

  it('exits 2', () => {
    expect(reply.code).toBe(2);
  });

  it('prints one usage line', () => {
    expect(reply.lines).toHaveLength(1);
    expect(reply.lines[0]).toContain('usage: threshold');
  });
});
