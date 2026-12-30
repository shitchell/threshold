import { describe, expect, it } from 'vitest';
import { world } from '../../../tests/support/in-process';

describe('threshold help: the line of inspect', () => {
  it('names diagnostics, and the card is still at most 40 lines', async () => {
    const reply = await world().threshold('help');
    const line = reply.lines.filter((each) => /^  inspect /.test(each));
    expect(line).toHaveLength(1);
    expect(line[0]).toContain('| diagnostics [--last N]');
    expect(reply.lines.length).toBeLessThanOrEqual(40);
  });
});

describe('threshold inspect diagnostics, called wrongly', () => {
  it.each([[['inspect', 'diagnostics', 'dice']], [['inspect', 'diagnostics', '--failed']], [['inspect', 'room', '--last', '3']], [['inspect', 'traveler', 'ada', '--last', '3']]])(
    '%j is a usage error whose line names diagnostics, exit code 2',
    async (args) => {
      const reply = await world().threshold(...args);
      expect(reply.code).toBe(2);
      expect(reply.lines[0]).toMatch(/^usage: threshold inspect .*\| diagnostics \[--last N\]$/);
    },
  );

  it('--last few is a usage error that says what --last needs, as it is of inspect log, exit code 2', async () => {
    const { threshold } = world();
    const reply = await threshold('inspect', 'diagnostics', '--last', 'few');
    expect(reply.code).toBe(2);
    expect(reply.lines[0]).toMatch(/^usage: --last needs a whole number/);
    expect(reply).toEqual(await threshold('inspect', 'log', 'ABCD', '--last', 'few'));
  });
});
