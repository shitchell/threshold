import { describe, expect, it } from 'vitest';
import { loaded, world } from '../../../tests/support/in-process';

const fixtures = await loaded('armoury', 'poke');

describe('the inventory block is in the view of every Game', () => {
  it('what ada took in the armoury is a block of her whole view there, in the hall and in a second Game; bo, who took nothing, has no such block in any of them', async () => {
    const { threshold } = world({ games: ['hub'], fixtures });
    const view = async (name: string) => (await threshold('look', '--as', name, '--all')).lines.join('\n');
    expect((await threshold('do', '--as', 'ada', 'enter armoury', 'grab apple')).code).toBe(0);
    expect((await threshold('do', '--as', 'bo', 'enter armoury')).code).toBe(0);
    expect(await view('ada')).toContain('inventory: apple (apple-1)');
    expect(await view('bo')).not.toContain('inventory:');

    await threshold('do', '--as', 'ada', 'leave');
    await threshold('do', '--as', 'bo', 'leave');
    expect(await view('ada')).toContain('inventory: apple (apple-1)');
    expect(await view('bo')).not.toContain('inventory:');

    expect((await threshold('do', '--as', 'ada', 'enter poke')).code).toBe(0);
    expect((await threshold('do', '--as', 'bo', 'enter poke')).code).toBe(0);
    expect(await view('ada')).toContain('inventory: apple (apple-1)');
    expect(await view('bo')).not.toContain('inventory:');
  });
});
