import { describe, expect, it } from 'vitest';
import { hall, world } from '../support/in-process';

/**
 * Break, M1-10: the second Check line where a join code would spell the id of a Game. `enter <game|code>` takes one
 * word, a code first and whatever its case, so a Room whose code is POKE would stand in the door of the Game `poke`:
 * `enter poke` would lead into that Room, whatever its Game.
 *
 * Under seed 772265 the first code a Realm draws, the hub's, is POKE. The first test shows that through the text
 * client, on a server without the Game: if it is red, the generator has changed, and the seed is to be found again
 * (the first seed for which `joinCode(seeded(seed), { has: () => false })` gives POKE).
 */

const seed = 772265;
const codeOf = (line: string) => / ([A-Z]{4}) · here:/.exec(line)?.[1] ?? '';

describe('a join code that would spell the id of a Game', () => {
  it('is drawn where no Game has that id: without poke, the hub of this seed is POKE', async () => {
    const { threshold } = world({ seed });
    expect(codeOf(hall(await threshold('look', '--as', 'ada')))).toBe('POKE');
  });

  it('is not drawn while that Game is served: with poke, the hub has another code', async () => {
    const { threshold } = world({ seed, fixtures: ['poke'] });
    const hub = hall(await threshold('look', '--as', 'ada'));
    expect(hub).toContain('hub');
    expect(codeOf(hub)).toMatch(/^[A-Z]{4}$/);
    expect(codeOf(hub)).not.toBe('POKE');
  });

  it('so enter poke leads into a Room of poke, exit code 0, and bo shares it by its code', async () => {
    const { threshold } = world({ seed, fixtures: ['poke'] });
    const ada = await threshold('do', '--as', 'ada', 'enter poke');
    const bo = await threshold('do', '--as', 'bo', `enter ${codeOf(hall(ada))}`);
    expect(ada.code).toBe(0);
    expect(hall(ada)).toContain('poke ');
    expect(codeOf(hall(ada))).not.toBe('POKE');
    expect(hall(bo)).toContain('here: ada · bo (you)');
  });
});
