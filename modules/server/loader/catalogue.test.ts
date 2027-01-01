import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { diagnosticList } from '../diagnostics';
import { moments, WRITE_IT } from '../spines/answers';
import { gameFolders, load, loadAll } from './catalogue';
import { readLibrary } from './library';
import { defaults } from './settings';
import { table } from './table';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const { library } = readLibrary(join(root, 'library'));
const refused = (path: string): string => join(root, 'tests/fixtures/refused', path);

describe('the seven Games', () => {
  const seven = ['hub', 'party-prompt', 'party-prompt-family', 'text-adventure', 'text-adventure-barrow', 'trivia', 'trivia-hearts'];

  it('are the folders of games/ that hold a game.ts', () => {
    expect(gameFolders(join(root, 'games')).map((folder) => basename(folder))).toEqual(seven);
  });

  it('are each accepted, with six answers and none left to write', async () => {
    const loaded = await Promise.all(seven.map((id) => load(join(root, 'games', id), defaults, library)));
    const whole = loaded.filter((each) => each.accepted && Object.keys(each.answers ?? {}).join() === moments.join() && !Object.values(each.answers ?? {}).some(({ answer }) => answer === undefined || answer === WRITE_IT));
    expect(whole.map((each) => each.id)).toEqual(seven);
  });

  it('each print the six answers in their table', async () => {
    const tables = await Promise.all(seven.map(async (id) => table(await load(join(root, 'games', id), defaults, library)).find((line) => line.includes('enter ')) ?? ''));
    const named = tables.map((answers) => moments.filter((moment) => new RegExp(`(^| )${moment} \\S`).test(answers)).length);
    expect(named).toEqual([6, 6, 6, 6, 6, 6, 6]);
  });
});

describe('a game file that cannot be imported', () => {
  const folder = mkdtempSync(join(tmpdir(), 'loader-'));
  afterAll(() => rmSync(folder, { recursive: true }));

  it('is refused as bad-shape, with what the import said', async () => {
    mkdirSync(join(folder, 'throws'));
    writeFileSync(join(folder, 'throws/game.ts'), "throw new Error('the cellar is flooded')\n");
    const loaded = await load(join(folder, 'throws'), defaults, library);
    expect(loaded).toMatchObject({ id: 'throws', accepted: false, code: 'bad-shape' });
    expect(loaded.reasons[0]?.message).toContain('the cellar is flooded');
  });

  it('is not a Game folder when it has no game.ts', () => {
    mkdirSync(join(folder, 'notes'));
    expect(gameFolders(folder).map((each) => basename(each))).toEqual(['throws']);
  });
});

describe('loading several Games', () => {
  it('refuses one and still loads the others: refusal is per Game', async () => {
    const loaded = await loadAll([join(root, 'games/trivia'), refused('core-unwritten/no-vitality'), join(root, 'games/hub')], defaults, diagnosticList(), library);
    expect(loaded.map((each) => each.accepted)).toEqual([true, false, true]);
  });

  it('writes each refusal and each warning into the list of load diagnostics', async () => {
    const list = diagnosticList();
    await loadAll([join(root, 'games/trivia'), refused('core-unwritten/no-vitality'), join(root, 'games/hub')], defaults, list, library);
    expect(list.entries().map(({ level, game, code }) => [level, game, code])).toEqual([
      ['error', 'no-vitality', 'core-unwritten'],
      ['warning', 'hub', 'built-later'],
    ]);
  });
});
