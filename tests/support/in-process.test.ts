import { describe, expect, it } from 'vitest';
import { hall, loaded, world, type Reply } from './in-process';

/** What bo is answered when he enters `poke` after ada, in a world that serves the fixtures named. */
async function entered(fixtures: string[]): Promise<Reply> {
  const { threshold } = world({ fixtures });
  await threshold('do', '--as', 'ada', 'enter poke');
  return threshold('do', '--as', 'bo', 'enter poke');
}

describe('world, given fixture Games', () => {
  it('serves a fixture by its name', async () => {
    const reply = await entered(['poke']);
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('here: ada · bo (you)');
  });

  it('serves a fixture by the path of its folder, as by its name', async () => {
    const reply = await entered(['tests/fixtures/games/poke']);
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('here: ada · bo (you)');
  });

  it('serves a Game of any folder once it is loaded: the Game of that folder, with its one seat, not the fixture of that name', async () => {
    const reply = await entered(await loaded('tests/fixtures/paths/poke'));
    expect(reply.code).toBe(0);
    expect(hall(reply)).toContain('here: ada · watching: bo (you)');
  });

  it('gives back the names it loaded, for a world to take', async () => {
    expect(await loaded('poke', 'tests/fixtures/paths/poke')).toEqual(['poke', 'tests/fixtures/paths/poke']);
  });

  it('makes no world for the path of a Game that is not loaded: it names the path, and how to load it', () => {
    expect(() => world({ fixtures: ['tests/break/M1-10/state-with-a-symbol'] })).toThrow(/tests\/break\/M1-10\/state-with-a-symbol is not loaded.*await loaded\(/);
  });

  it('makes no world for a path that leads nowhere, and loads none: one line names it', async () => {
    expect(() => world({ fixtures: ['tests/break/nowhere'] })).toThrow(/--fixtures names "tests\/break\/nowhere": no game\.ts in .*tests\/break\/nowhere/);
    await expect(loaded('tests/break/nowhere')).rejects.toThrow(/no game\.ts in .*tests\/break\/nowhere/);
  });

  it('makes no world for a folder that holds no game file', () => {
    expect(() => world({ fixtures: ['tests/fixtures/games'] })).toThrow(/no game\.ts in .*tests\/fixtures\/games/);
  });

  it('makes no world for one word that is no fixture and no folder: it names the nearest fixture', () => {
    expect(() => world({ fixtures: ['pokee'] })).toThrow(/"pokee".*did you mean poke\?/);
  });

  it('makes no world for two Games of one name', async () => {
    await loaded('tests/fixtures/paths/poke');
    expect(() => world({ fixtures: ['poke', 'tests/fixtures/paths/poke'] })).toThrow(/two Games are named poke/);
  });

  it('serves a Game given by its path that the loader refuses as one given by its name: no door of the hub leads to it', async () => {
    const byName = await world({ fixtures: ['sealed-door'] }).threshold('do', '--as', 'ada', 'enter sealed-door');
    const byPath = await world({ fixtures: await loaded('tests/fixtures/refused/no-spine/bare') }).threshold('do', '--as', 'ada', 'enter bare');
    expect(byPath.code).toBe(1);
    expect(byPath.code).toBe(byName.code);
    expect(byPath.lines[0]?.replaceAll('bare', 'sealed-door')).toBe(byName.lines[0]);
  });
});

describe('holding, given a call that keeps its surface open', () => {
  it("gives a wait once its surface is connected: a look of the same traveler made next is a companion's, and the wait ends with what happens after", async () => {
    const { threshold, holding } = world({ games: ['hub'], fixtures: ['kept'] });
    const code = / ([A-Z]{4}) · here:/.exec(hall(await threshold('do', '--as', 'bo', 'enter kept')))?.[1] ?? '';
    await threshold('do', '--as', 'ada', `enter ${code}`);
    const { held } = await holding('wait', '--as', 'bo', '--timeout', '30s');
    const looked = await threshold('look', '--as', 'bo');
    await threshold('do', '--as', 'ada', 'leave');
    const waited = await held;

    expect(looked.lines.at(-1)).toBe('commands: takeover');
    expect(waited.code).toBe(0);
    expect(waited.lines).toContain('ada waves goodbye.');
  }, 60_000);

  it('is an error where the call ends and no surface of it was connected: it gives the exit code and what the call printed', async () => {
    const { holding } = world({ games: ['hub'] });

    await expect(holding('wait', '--as', 'bo', '--for', 'nothing')).rejects.toThrow(/ended with no surface connected: exit 2 · usage: threshold wait /);
  });
});
