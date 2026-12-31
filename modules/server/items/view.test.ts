import { describe, expect, it } from 'vitest';
import { loaded, world } from '../../../tests/support/in-process';

const fixtures = await loaded('armoury', 'poke');

describe('the inventory block is in the view of every Game', () => {
  const view = async (threshold: ReturnType<typeof world>['threshold'], name: string) => (await threshold('look', '--as', name, '--all')).lines.join('\n');

  it('what ada took in the armoury is a block of her whole view there, in the hall and in a second Game', async () => {
    const { threshold } = world({ games: ['hub'], fixtures });
    expect((await threshold('do', '--as', 'ada', 'enter armoury', 'grab apple')).code).toBe(0);
    expect(await view(threshold, 'ada')).toContain('inventory: apple (apple-1)');
    await threshold('do', '--as', 'ada', 'leave');
    expect(await view(threshold, 'ada')).toContain('inventory: apple (apple-1)');
    expect((await threshold('do', '--as', 'ada', 'enter poke')).code).toBe(0);
    expect(await view(threshold, 'ada')).toContain('inventory: apple (apple-1)');
  });

  it('bo, who took nothing, has the block too in each of the three, as an inventory of nothing, and ada beside him holds the apple', async () => {
    const { threshold } = world({ games: ['hub'], fixtures });
    const nothing = async () => {
      const whole = await view(threshold, 'bo');
      expect(whole).toContain('inventory: nothing');
      expect(whole).not.toContain('apple-1');
    };
    expect((await threshold('do', '--as', 'ada', 'enter armoury', 'grab apple')).code).toBe(0);
    expect((await threshold('do', '--as', 'bo', 'look')).code).toBe(0);
    await nothing();
    expect((await threshold('do', '--as', 'bo', 'enter armoury')).code).toBe(0);
    await nothing();
    expect((await threshold('do', '--as', 'bo', 'leave')).code).toBe(0);
    await nothing();
    expect((await threshold('do', '--as', 'bo', 'enter poke')).code).toBe(0);
    await nothing();
    expect(await view(threshold, 'ada')).toContain('inventory: apple (apple-1)');
  });
});
