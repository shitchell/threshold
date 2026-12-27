import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const threshold = fileURLToPath(new URL('../../bin/threshold', import.meta.url));

interface Reply {
  code: number | null;
  lines: string[];
}

function call(home: string, args: string[]): Reply {
  const reply = spawnSync(threshold, args, { encoding: 'utf8', env: { ...process.env, THRESHOLD_HOME: home } });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

describe('one act is one batch, through real processes and a real socket', () => {
  const home = mkdtempSync(join(tmpdir(), 'threshold-'));
  const got = {} as Record<'poked' | 'overspent' | 'looked', Reply>;

  beforeAll(() => {
    call(home, ['up', '--seed', '7', '--fixtures', 'poke']);
    call(home, ['do', '--as', 'ada', 'enter poke']);
    got.poked = call(home, ['do', '--as', 'ada', 'poke']);
    got.overspent = call(home, ['do', '--as', 'ada', 'overspend']);
    got.looked = call(home, ['do', '--as', 'ada', 'look']);
  }, 180_000);

  afterAll(() => {
    call(home, ['down']);
  }, 30_000);

  it('ada pokes: the act is applied whole and its effect printed, a line score 0 → 1, exit code 0', () => {
    expect(got.poked.code).toBe(0);
    expect(got.poked.lines).toContain('score 0 → 1');
  });

  it('ada overspends: refused with its reason, exit code 1', () => {
    expect(got.overspent.code).toBe(1);
    expect(got.overspent.lines.join('\n')).toContain('No coins left');
    expect(got.overspent.lines.join('\n')).not.toContain('→');
  });

  it('the batch with the failed effect left nothing behind: look still shows score 1 and the one coin', () => {
    expect(got.looked.code).toBe(0);
    expect(got.looked.lines.join('\n')).toMatch(/\bscore 1\b/);
    expect(got.looked.lines.join('\n')).toMatch(/\bcoins 1\b/);
  });
});
