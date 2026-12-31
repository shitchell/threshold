import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loaded, world } from '../../../tests/support/in-process';
import { verbs } from './verb';

const fixtures = await loaded('armoury');

/** The real server through the real text client, with the armoury beside trivia: what `as(name)` types is sent as that traveler. */
function realm() {
  const { threshold } = world({ games: ['hub', 'trivia'], fixtures });
  const as = (who: string) => (...typed: string[]) => threshold('do', '--as', who, ...typed);
  const view = async (who: string) => (await threshold('look', '--as', who, '--all')).lines.join('\n');
  return { threshold, as, view };
}

/** Trivia, started: ada, who carries the armoury's pistol, and bo, in one Room. */
async function armed() {
  const { threshold, as, view } = realm();
  await as('ada')('enter armoury', 'grab pistol', 'leave');
  const code = / lobby ([A-Z]{4}) /.exec((await as('ada')('enter trivia')).lines.join('\n'))?.[1] ?? '';
  await as('bo')(`enter ${code}`);
  await as('ada')('start');
  return { threshold, code, view, ada: as('ada'), bo: as('bo') };
}

describe("a verb's mechanics: what one use does to the instance that is used", () => {
  const spend = (verb: string, state: Record<string, unknown>) => verbs.get(verb)?.spend(state);

  it('consume uses the instance up, whatever its state', () => {
    expect(spend('consume', {})).toEqual({ usedUp: true });
    expect(spend('consume', { loaded: 3 })).toEqual({ usedUp: true });
  });

  it('shoot spends one loaded round and keeps the rest of the state; with none loaded it is refused as empty', () => {
    expect(spend('shoot', { loaded: 2, worn: true })).toEqual({ state: { loaded: 1, worn: true } });
    expect(spend('shoot', { loaded: 0 })).toEqual({ refused: 'empty' });
    expect(spend('shoot', {})).toEqual({ refused: 'empty' });
  });

  it('amplify spends nothing', () => {
    expect(spend('amplify', { loaded: 2 })).toEqual({ kept: true });
  });

  it('shoot takes an aim, and consume and amplify take none', () => {
    expect([...verbs].map(([name, verb]) => [name, verb.aimed])).toEqual([['amplify', false], ['consume', false], ['shoot', true]]);
  });
});

describe('a shot at a card of glass, in trivia', () => {
  it("is in the log of its Room as the verb's spend and then a strike, each applied", async () => {
    const { threshold, code, ada } = await armed();

    expect((await ada('shoot pistol B')).code).toBe(0);

    const log = (await threshold('inspect', 'log', code, '--last', '1')).lines.join('\n');
    expect(log).toMatch(/spend\b[^\n]*applied/);
    expect(log).toMatch(/strike\b[^\n]*applied/);
    expect(log.indexOf('spend')).toBeLessThan(log.indexOf('strike'));
  });

  it('takes the card out of the poll in the whole view of who shot and of the other, and leaves the other cards', async () => {
    const { view, ada } = await armed();
    const cards = async (name: string) => (await view(name)).split('\n').filter((line) => line.includes('A Jupiter'));
    expect(await cards('bo')).toEqual([expect.stringContaining('B Saturn')]);

    await ada('shoot pistol B');

    for (const name of ['ada', 'bo']) {
      const [poll, ...more] = await cards(name);
      expect(more).toEqual([]);
      expect(poll).toContain('C Uranus');
      expect(poll).not.toContain('Saturn');
    }
  });

  it('with the sixth round spent the pistol is empty: a seventh shot is refused, and the card it was aimed at stands', async () => {
    const { view, ada } = await armed();
    for (const card of ['A', 'B', 'C']) expect((await ada(`shoot pistol ${card}`)).code).toBe(0);
    const { as } = { as: ada };
    expect((await as('leave', 'enter armoury')).code).toBe(0);
    for (const shot of [4, 5, 6]) expect((await ada('shoot pistol apple')).lines.join('\n')).toContain(`loaded ${7 - shot} → ${6 - shot}`);

    const seventh = await ada('shoot pistol apple');

    expect(seventh.code).toBe(1);
    expect(seventh.lines.join('\n')).toContain('is empty');
    expect(await view('ada')).toContain('inventory: pistol (pistol-1)');
  });
});

describe('a use that is refused spends nothing', () => {
  it('an apple in the lobby of trivia, where nothing gives it a meaning, is still a block of the whole view of who carries it', async () => {
    const { as, view } = realm();
    await as('ada')('enter armoury', 'grab apple', 'leave', 'enter trivia');

    const refused = await as('ada')('consume apple');

    expect(refused.code).toBe(1);
    expect(await view('ada')).toContain('inventory: apple (apple-1)');
  });

  it('is among the hidden commands of the whole view, with why it would be refused', async () => {
    const { as, view } = realm();
    await as('ada')('enter armoury', 'grab apple', 'leave', 'enter trivia');

    expect(await view('ada')).toContain('not now: consume — You cannot consume apple here.');
  });
});

describe('the Game of trivia says what an apple means, and names no item', () => {
  it('games/trivia/game.ts holds no word of a pistol', () => {
    expect(readFileSync(new URL('../../../games/trivia/game.ts', import.meta.url), 'utf8')).not.toContain('pistol');
  });
});
