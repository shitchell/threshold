import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loaded, world, type Reply } from '../../../tests/support/in-process';

/** A Game with a rule that is not pure, `roll`, and a pure one, `spend`, possible while a coin is left. */
const dice = fileURLToPath(new URL('../../../tests/fixtures/paths/dice', import.meta.url));
await loaded(dice);

const text = (reply: Reply) => reply.lines.join('\n');
const commandsOf = (reply: Reply) => (reply.lines.at(-1) ?? '').replace(/^.*commands: /, '').split(' · ');
/** How many server notices a reply counts: the number on its line, and 0 where it has no such line. */
const noticesOf = (reply: Reply) => Number(/^(\d+) server notices?$/m.exec(text(reply))?.[1] ?? 0);

/** The real server with the hub and one fixture Game, and ada in a Room of it through the real text client. */
async function entered(fixture: string, id = fixture) {
  const { threshold } = world({ games: ['hub'], fixtures: [fixture] });
  const ada = (...commands: string[]) => threshold('do', '--as', 'ada', ...commands);
  await ada(`enter ${id}`);
  return { threshold, ada };
}

afterEach(() => vi.unstubAllEnvs());

describe('the command list is filtered by the dry run', () => {
  it('in poke overspend would fail, so do --as ada look does not list it; what would be accepted is listed', async () => {
    const { ada } = await entered('poke');
    const listed = commandsOf(await ada('look'));
    expect(listed).toEqual(expect.arrayContaining(['poke', 'try']));
    expect(listed).not.toContain('overspend');
    expect(listed).not.toContain('typo');
  });

  it('sent anyway, overspend is refused with its reason, exit code 1', async () => {
    const { ada } = await entered('poke');
    const reply = await ada('overspend');
    expect(reply.code).toBe(1);
    expect(reply.lines[0]).toMatch(/^No coins left\. · commands: /);
  });

  it('look --all lists it with that reason, above the commands; look alone does not name it', async () => {
    const { threshold } = await entered('poke');
    const all = await threshold('look', '--as', 'ada', '--all');
    expect(all.code).toBe(0);
    expect(all.lines.filter((line) => /overspend.*No coins left\./.test(line))).toHaveLength(1);
    expect(all.lines.at(-1)).toMatch(/^commands: /);
    expect(commandsOf(all)).not.toContain('overspend');
    expect(text(await threshold('look', '--as', 'ada'))).not.toMatch(/overspend/);
  });

  it('the dry run keeps nothing: after the list was made twice, the first poke still takes the score from 0 to 1', async () => {
    const { threshold, ada } = await entered('poke');
    await threshold('look', '--as', 'ada');
    await threshold('look', '--as', 'ada', '--all');
    expect((await ada('poke')).lines).toContain('score 0 → 1');
  });

  it('a command leaves the list when its dry run starts to fail: spend is listed while a coin is left, and hidden with why once it is spent', async () => {
    const { threshold, ada } = await entered(dice, 'dice');
    expect(commandsOf(await ada('look'))).toContain('spend');
    const spent = await ada('spend');
    expect(spent.code).toBe(0);
    expect(commandsOf(spent)).not.toContain('spend');
    expect(text(await threshold('look', '--as', 'ada', '--all'))).toMatch(/spend.*No coins left\./);
  });
});

describe('THRESH_STRICT=1: every rule is asked twice, and two different lists are a diagnostic', () => {
  it('a rule that calls Math.random raises one server notice, however often it runs; a pure rule raises none', async () => {
    vi.stubEnv('THRESH_STRICT', '1');
    const { threshold, ada } = await entered(dice, 'dice');
    const before = noticesOf(await threshold('look', '--as', 'ada'));
    expect((await ada('spend')).code).toBe(0);
    expect(noticesOf(await threshold('look', '--as', 'ada'))).toBe(before);
    expect((await ada('roll')).code).toBe(0);
    expect((await ada('roll')).code).toBe(0);
    expect(noticesOf(await threshold('look', '--as', 'ada'))).toBe(before + 1);
  });

  it('without it the same rule raises none', async () => {
    vi.stubEnv('THRESH_STRICT', '0');
    const { threshold, ada } = await entered(dice, 'dice');
    const before = noticesOf(await threshold('look', '--as', 'ada'));
    expect((await ada('roll')).code).toBe(0);
    expect(noticesOf(await threshold('look', '--as', 'ada'))).toBe(before);
  });

  it('the diagnostic names the rule and its Game, once', async () => {
    vi.stubEnv('THRESH_STRICT', '1');
    const { threshold, ada } = await entered(dice, 'dice');
    const before = noticesOf(await threshold('look', '--as', 'ada'));
    expect((await ada('roll')).code).toBe(0);
    expect((await ada('roll')).code).toBe(0);
    const reply = await threshold('inspect', 'diagnostics');
    expect(reply.code).toBe(0);
    expect(noticesOf(reply)).toBe(before + 1);
    const naming = reply.lines.filter((line) => line.includes('impure-rule'));
    expect(naming).toHaveLength(1);
    expect(naming[0]).toContain('dice');
    expect(naming[0]).toContain('actions.roll');
    expect(naming[0]).toContain('gave two different lists of effects');
    expect(reply.lines.at(-1)).toBe(naming[0]);
  });

  it('a pure rule adds no line: after spend, inspect diagnostics counts what it counted and no line names actions.spend; after roll it counts one more', async () => {
    vi.stubEnv('THRESH_STRICT', '1');
    const { threshold, ada } = await entered(dice, 'dice');
    const asked = async () => {
      const reply = await threshold('inspect', 'diagnostics');
      expect(reply.lines[0]).toMatch(/^\d+ server notices?$/);
      return { count: noticesOf(reply), lines: reply.lines };
    };
    const before = await asked();
    expect((await ada('spend')).code).toBe(0);
    const after = await asked();
    expect(after.count).toBe(before.count);
    expect(after.lines).toEqual(before.lines);
    expect(after.lines.join('\n')).not.toContain('actions.spend');
    expect((await ada('roll')).code).toBe(0);
    expect((await asked()).count).toBe(before.count + 1);
  });
});
