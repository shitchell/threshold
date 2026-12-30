import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loaded, world, type Reply } from '../../../tests/support/in-process';

/** The fixture Games of `tests/fixtures/refused/`, each by its folder. The loader refuses seven, with a notice for each reason; the eighth only the type checker refuses. */
const refused = [
  'bad-shape/no-game-call',
  'bad-shape/state-holds-a-function',
  'contradiction/out-without-rounds',
  'core-unwritten/no-vitality',
  'no-spine/bare',
  'not-built/uses-deck',
  'not-built/uses-turns',
  'type-error/misspelt-cost',
].map((name) => fileURLToPath(new URL(`../../../tests/fixtures/refused/${name}`, import.meta.url)));
const noVitality = refused.find((folder) => folder.endsWith('no-vitality')) ?? '';
await loaded(...refused);

/** How many server notices a reply counts: the number on its line, and 0 where it has no such line. */
const counted = (reply: Reply) => Number(/^(\d+) server notices?$/m.exec(reply.lines.join('\n'))?.[1] ?? 0);

/** A server whose hub loads with a warning, and two Games the loader refused: one for its spine, one for a core answer. */
async function noticed() {
  const { threshold } = world({ games: ['hub'], fixtures: ['sealed-door', noVitality] });
  const looked = counted(await threshold('look', '--as', 'ada'));
  return { threshold, looked, reply: await threshold('inspect', 'diagnostics') };
}

describe('threshold inspect diagnostics: the notices the server holds', () => {
  it('prints one line that counts them — the number look counts — and under it one line for each, exit code 0', async () => {
    const { looked, reply } = await noticed();
    expect(reply.code).toBe(0);
    expect(looked).toBe(3);
    expect(reply.lines[0]).toBe('3 server notices');
    expect(reply.lines).toHaveLength(4);
  });

  it('each line holds the code of its notice, its Game and its message, which names the key', async () => {
    const lines = (await noticed()).reply.lines.slice(1);
    const holding = (...parts: string[]) => lines.filter((line) => parts.every((part) => line.includes(part)));
    expect(holding('no-spine', 'sealed-door', 'no spine: the Game has none of world, rounds and turns')).toHaveLength(1);
    expect(holding('core-unwritten', 'no-vitality', 'vitality: the text world leaves it to the Game')).toHaveLength(1);
    expect(holding('built-later', 'hub', 'not built yet')).toHaveLength(1);
  });

  it('says of each whether it is an error or a warning, and ends it with its hint', async () => {
    const lines = (await noticed()).reply.lines.slice(1);
    expect(lines.find((line) => line.includes('sealed-door'))).toMatch(/^\s+error no-spine · sealed-door · .* — write at least one$/);
    expect(lines.find((line) => line.includes('built-later'))).toMatch(/^\s+warning built-later · hub · .* — trigger: /);
  });

  it('where the server holds none, prints one line that says so, exit code 0', async () => {
    const { threshold } = world({ games: [], fixtures: ['plain-hub', 'poke'], settings: { hub: 'plain-hub' } });
    expect(counted(await threshold('look', '--as', 'ada'))).toBe(0);
    const reply = await threshold('inspect', 'diagnostics');
    expect(reply.code).toBe(0);
    expect(reply.lines).toEqual(['0 server notices']);
  });

  it('counts one where it holds one', async () => {
    const reply = await world({ games: ['hub'], fixtures: ['poke'] }).threshold('inspect', 'diagnostics');
    expect(reply.lines[0]).toBe('1 server notice');
    expect(reply.lines).toHaveLength(2);
  });

  it('with more than ten prints the last ten under a line that says how many came before; --last N prints the last N', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['sealed-door', ...refused] });
    const held = counted(await threshold('look', '--as', 'ada'));
    expect(held).toBeGreaterThan(10);

    const whole = await threshold('inspect', 'diagnostics', '--last', String(held));
    expect(whole.lines).toHaveLength(held + 1);
    expect(whole.lines[0]).toBe(`${held} server notices`);

    const brief = await threshold('inspect', 'diagnostics');
    expect(brief.lines).toHaveLength(12);
    expect(brief.lines[0]).toBe(`${held} server notices`);
    expect(brief.lines[1]).toMatch(new RegExp(`\\b${held - 10} notices? before these\\b.*--last`));
    expect(brief.lines.slice(2)).toEqual(whole.lines.slice(-10));

    const three = await threshold('inspect', 'diagnostics', '--last', '3');
    expect(three.code).toBe(0);
    expect(three.lines).toEqual([`${held} server notices`, ...whole.lines.slice(-3)]);
  });

  it('is no traveler and changes nothing: asked twice it prints the same, and the hub holds who it held', async () => {
    const { threshold, reply } = await noticed();
    const hub = async () => (await threshold('inspect', 'room')).lines.find((line) => / hub · /.test(line)) ?? 'no hub';
    const before = await hub();
    expect(reply.code).toBe(0);
    expect(await threshold('inspect', 'diagnostics')).toEqual(reply);
    expect(await hub()).toBe(before);
  });
});
