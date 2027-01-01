import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { world } from '../../tests/support/in-process';

const subcommands = readdirSync(new URL('./subcommands/', import.meta.url))
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
  .map((file) => file.slice(0, -'.ts'.length));

describe('threshold help, the tool card', () => {
  it('finds the subcommands this chunk brings', () => {
    expect(subcommands).toEqual(expect.arrayContaining(['do', 'down', 'help', 'look', 'serve', 'up', 'usage']));
  });

  it.each(subcommands)('has a line for %s', async (name) => {
    const reply = await world().threshold('help');
    expect(reply.lines.filter((line) => new RegExp(`^  ${name}( |$)`).test(line))).toHaveLength(1);
  });

  it('is at most 40 lines, and its exit code is 0', async () => {
    const reply = await world().threshold('help');
    expect(reply.code).toBe(0);
    expect(reply.lines.length).toBeLessThanOrEqual(40);
    expect(reply.lines.length).toBeGreaterThan(subcommands.length);
  });

  it('names --show on the line of run, and says what it prints', async () => {
    const reply = await world().threshold('help');
    const run = reply.lines.find((line) => line.startsWith('  run ')) ?? '';
    expect(run.split('   ')[0]).toContain('[--show]');
    expect(run).toMatch(/ --show: .*step line.*shown/);
  });

  it('names --fixtures on the line of check, and says what it lists', async () => {
    const reply = await world().threshold('help');
    const check = reply.lines.find((line) => line.startsWith('  check ')) ?? '';
    expect(check.split('   ')[0]).toContain('[--fixtures]');
    expect(check).toMatch(/ --fixtures: .*tests\/fixtures\/games.*six answers.*lays/);
  });

  it('says how a control character is printed, and on the line of run that a file fails for one', async () => {
    const reply = await world().threshold('help');
    expect(reply.lines.some((line) => /control character.*printed as its escape, \\u001f.*--json/.test(line))).toBe(true);
    expect(reply.lines.find((line) => line.startsWith('  run '))).toMatch(/fails.*shown a control character/);
  });

  it('says what the exit codes mean', async () => {
    const reply = await world().threshold('help');
    expect(reply.lines.some((line) => line.includes('0 accepted') && line.includes('1 refused') && line.includes('2 usage'))).toBe(true);
  });
});
