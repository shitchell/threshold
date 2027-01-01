import { fileURLToPath } from 'node:url';
import { board, budget, deck, flag, game, int } from 'threshold';
import { describe, expect, it } from 'vitest';
import { diagnosticList } from '../diagnostics';
import { builtSpines } from '../spines/answers';
import { stopsBoot } from './catalogue';
import { diagnose, judge, type Loaded } from './judge';
import { readLibrary } from './library';
import { defaults, withSet } from './settings';
import { table } from './table';

const spines = await builtSpines();
const { library } = readLibrary(fileURLToPath(new URL('../../../library', import.meta.url)));

const porch = { kind: 'text', start: 'porch', places: { porch: { text: 'A porch.' } } } as const;
const quiz = { count: 1, steps: { play: { lasts: '30s' } } } as const;

const load = (exported: unknown, settings = defaults): Loaded => judge('fixture', exported, spines, settings, library);
const codes = (loaded: Loaded): string[] => loaded.reasons.map((reason) => reason.code);
const from = (loaded: Loaded): string[] => Object.values(loaded.answers ?? {}).map((each) => each.from);

describe('the loader, step 1: the shape', () => {
  it('refuses what game() did not make as bad-shape', () => {
    expect(load({ rounds: quiz })).toMatchObject({ accepted: false, code: 'bad-shape' });
  });

  it('refuses a key the contract does not have, naming where it is', () => {
    const loaded = load({ def: { rounds: { ...quiz, rouns: 3 } } });
    expect(loaded.code).toBe('bad-shape');
    expect(loaded.reasons[0]?.message).toContain('rounds');
    expect(loaded.reasons[0]?.message).toContain('rouns');
  });

  it('goes no further than the shape when the shape is wrong', () => {
    expect(codes(load({ def: { players: 'two' } }))).toEqual(['bad-shape']);
  });

  it('refuses state that a Room could not copy, naming where in the state that is', () => {
    const loaded = load(game({ world: { kind: 'hall' }, state: { count: 0, rows: [{ bump: () => 1 }] } }));
    expect(loaded.code).toBe('bad-shape');
    expect(loaded.reasons).toHaveLength(1);
    expect(loaded.reasons[0]?.message).toContain('state.rows.0.bump');
  });

  it('accepts state that is data all the way down', () => {
    expect(load(game({ world: { kind: 'hall' }, state: { count: 0, rows: [{ words: ['a'], none: null }] } })).accepted).toBe(true);
  });
});

describe('the loader, step 2: the spine', () => {
  it('refuses a Game with none of world, rounds and turns as no-spine', () => {
    expect(load(game({ name: 'Bare', players: 2 }))).toMatchObject({ accepted: false, code: 'no-spine' });
  });

  it('does not ask a spine that is not built for its answers', () => {
    const loaded = load(game({ turns: 'alternate' }));
    expect(codes(loaded)).toEqual(['not-built']);
    expect(loaded.answers).toBeUndefined();
  });
});

describe('the loader, step 3: the six answers', () => {
  it('takes an answer from core when it is written, and from the spine when it is not', () => {
    const loaded = load(game({ world: porch, core: { vitality: 'health' } }));
    expect(loaded.accepted).toBe(true);
    expect(loaded.answers).toMatchObject({
      enter: { answer: 'anytime', from: 'text' },
      eliminate: { answer: 'leave', from: 'text' },
      vitality: { answer: 'health', from: 'core' },
    });
  });

  it('gives the six answers of rounds to a Game of rounds alone', () => {
    const loaded = load(game({ rounds: quiz }));
    expect(Object.values(loaded.answers ?? {}).map((each) => each.answer)).toEqual(['lobby', 'leave', 'na', 'na', 'na', 'by-score']);
    expect(from(loaded)).toEqual(['rounds', 'rounds', 'rounds', 'rounds', 'rounds', 'rounds']);
  });

  it('gives the six answers of the hall to a hub', () => {
    const loaded = load(game({ world: { kind: 'hall' } }));
    expect(Object.values(loaded.answers ?? {}).map((each) => each.answer)).toEqual(['anytime', 'leave', 'na', 'inventory', 'na', 'na']);
    expect(loaded.keep).toBe('forever');
  });

  it('lets rounds answer enter, eliminate and resolve over a world, and the world the rest', () => {
    const loaded = load(game({ world: porch, rounds: quiz, core: { vitality: 'na', eliminate: 'leave' } }));
    expect(from(loaded)).toEqual(['rounds', 'text', 'core', 'text', 'core', 'rounds']);
    expect(loaded.spine).toBe('text + rounds');
  });

  it('answers eliminate with spectate, from rounds, when rounds alone has vitality written', () => {
    const loaded = load(game({ rounds: quiz, core: { vitality: { ceiling: 3 } } }));
    expect(loaded.answers?.eliminate).toEqual({ answer: 'spectate', from: 'rounds' });
  });

  it('keeps eliminate na when rounds alone writes vitality as na', () => {
    expect(load(game({ rounds: quiz, core: { vitality: 'na' } })).answers?.eliminate).toEqual({ answer: 'na', from: 'rounds' });
  });

  it('keeps the eliminate a Game wrote, whatever its vitality', () => {
    const loaded = load(game({ rounds: quiz, core: { vitality: 'health', eliminate: 'leave' } }));
    expect(loaded.answers?.eliminate).toEqual({ answer: 'leave', from: 'core' });
  });

  it('refuses a WRITE IT answer that core leaves unwritten as core-unwritten', () => {
    const loaded = load(game({ world: porch }));
    expect(loaded).toMatchObject({ accepted: false, code: 'core-unwritten' });
    expect(loaded.reasons[0]?.message).toContain('vitality');
  });

  it('refuses out-until-next-round without rounds as a contradiction, and lists what is not built after it', () => {
    const loaded = load(game({ world: porch, core: { vitality: 'health', eliminate: 'out-until-next-round' } }));
    expect(loaded.code).toBe('contradiction');
    expect(codes(loaded)).toEqual(['contradiction', 'not-built']);
  });

  it('carries the code of the earliest step: core-unwritten before contradiction', () => {
    const loaded = load(game({ world: porch, core: { eliminate: 'out-until-next-round' } }));
    expect(loaded.code).toBe('core-unwritten');
    expect(codes(loaded)).toEqual(['core-unwritten', 'contradiction', 'not-built']);
  });
});

describe('the loader, with requireWrittenCore on', () => {
  const strict = { ...defaults, requireWrittenCore: true };

  it('refuses a Game that leaves answers to its spine, naming each one', () => {
    const loaded = load(game({ rounds: quiz, core: { exit: 'leave' } }), strict);
    expect(loaded.code).toBe('core-unwritten');
    expect(loaded.reasons.map((reason) => reason.message.split(':')[0])).toEqual(['enter', 'eliminate', 'acquire', 'vitality', 'resolve']);
  });

  it('says, for each, the answer the spine would have given', () => {
    expect(load(game({ rounds: quiz }), strict).reasons[0]?.hint).toContain("core.enter: 'lobby'");
  });

  it('accepts a Game that writes all six', () => {
    const all = { enter: 'lobby', exit: 'leave', eliminate: 'na', acquire: 'na', vitality: 'na', resolve: 'by-score' } as const;
    expect(load(game({ rounds: quiz, core: all }), strict).accepted).toBe(true);
  });

  it('is off by default', () => {
    expect(defaults.requireWrittenCore).toBe(false);
    expect(load(game({ rounds: quiz })).accepted).toBe(true);
  });
});

describe('a setting given as name=value', () => {
  it('switches the named setting, and leaves the other at its default', () => {
    expect(withSet(['requireWrittenCore=true'])).toEqual({ requireWrittenCore: true, refusedGameStopsBoot: false, strictNames: false });
  });

  it('refuses a value that is neither true nor false, saying what to write', () => {
    expect(withSet(['refusedGameStopsBoot=yes'])).toEqual({ refused: 'refusedGameStopsBoot is a switch · write refusedGameStopsBoot=true or refusedGameStopsBoot=false' });
  });
});

describe('the loader, step 4: what is not built', () => {
  const thing = (more: object) => ({ ...porch, things: { crate: { at: 'porch', ...more } } });
  const written = { vitality: 'na' } as const;

  it.each([
    ['a first-person world', game({ world: { kind: 'first-person', size: '40m' } }), "after v0's suite"],
    ['an arena world', game({ world: { kind: 'arena' } }), "after v0's suite"],
    ['teams', game({ rounds: quiz, teams: 2 }), 'the first team Game'],
    ['rounds.bestOf', game({ rounds: { ...quiz, bestOf: 3 } }), 'the first team Game'],
    ['rounds.wonBy', game({ rounds: { ...quiz, wonBy: 'last-standing' } }), 'the first team Game'],
    ['the round clock', game({ rounds: { ...quiz, lasts: '5min' } }), 'the first team Game'],
    ['the round clock', game({ rounds: { ...quiz, onTimeout: 'draw' } }), 'the first team Game'],
    ['deck()', game({ rounds: quiz, state: { table: { cards: deck() } } }), 'the first card Game'],
    ['choose', game({ rounds: quiz, actions: { play: { choose: ['spades'], do: () => [] } } }), 'the first card Game'],
    ['holds', game({ world: thing({ holds: { roll: 1, of: { apple: 1 } } }), core: written }), 'the first Game that declares one'],
    ['count', game({ world: thing({ count: 3 }), core: written }), 'the first Game that declares one'],
    ['every', game({ world: thing({ every: '10min' }), core: written }), 'the first Game that declares one'],
    ['items.lend', game({ rounds: quiz, items: { lend: ['pistol'] } }), 'the first Game that declares one'],
    ['items.prize', game({ rounds: quiz, items: { prize: 'apple' } }), 'the first Game that declares one'],
    ['acquire.limit', game({ world: porch, core: { vitality: 'na', acquire: { limit: '5kg' } } }), 'the first Game that declares one'],
    ['drift', game({ rounds: quiz, metrics: { air: int({ drift: { by: -1, every: '10s' } }) } }), 'the first Game that declares one'],
    ['while', game({ rounds: quiz, metrics: { wet: flag() }, conditions: { soaked: { while: { metric: 'wet', is: true } } } }), 'the first Game that declares one'],
    ['turns', game({ turns: { lasts: '30s' } }), 'M3'],
    ['board()', game({ rounds: quiz, state: { board: board(19, 19) } }), 'M3'],
    ["enter: 'seat'", game({ rounds: quiz, core: { enter: 'seat' } }), 'M3'],
    ['a side-view world', game({ world: { kind: 'side-view', map: ['@ ='], legend: { '=': 'floor' } } }), 'M4'],
    ['a side-view world', game({ rounds: quiz, views: { stage: { kind: 'side-view', map: [], legend: {} } } }), 'M4'],
    ["eliminate: 'respawn'", game({ rounds: quiz, core: { eliminate: 'respawn' } }), 'M4'],
    ["eliminate: 'out-until-next-round'", game({ world: porch, rounds: quiz, core: written }), 'M4'],
    ['pace', game({ rounds: quiz, conditions: { poisoned: { pace: '10s' } } }), 'M4'],
    ['a placards world', game({ world: { kind: 'placards' } }), 'M5'],
  ])('refuses %s as not-built, naming it and its trigger', (piece, made, trigger) => {
    const loaded = load(made);
    expect(loaded).toMatchObject({ accepted: false, code: 'not-built' });
    expect(codes(loaded)).toEqual(['not-built']);
    expect(loaded.reasons[0]?.message).toContain(piece);
    expect(loaded.reasons[0]?.hint).toContain(trigger);
  });

  it('lists every piece that is not built, not only the first', () => {
    const loaded = load(game({ rounds: { ...quiz, bestOf: 3 }, teams: 2, state: { cards: deck() } }));
    expect(loaded.reasons).toHaveLength(3);
  });

  it('accepts what M1 builds: a budget renewed each round, a poll, a condition paced by action', () => {
    const made = game({
      metrics: { guesses: budget({ start: 1, renew: 'round' }) },
      rounds: { each: ['one'], steps: { guess: { kind: 'poll', costs: 'guesses' } } },
      conditions: { poisoned: { pace: 'action' } },
    });
    expect(load(made)).toMatchObject({ accepted: true, reasons: [], warnings: [] });
  });
});

describe('the loader, a piece whose absence leaves every rule intact', () => {
  it('loads a Game with exchange, with a built-later warning that names M5', () => {
    const loaded = load(game({ world: { kind: 'hall' }, features: ['exchange'] }));
    expect(loaded.accepted).toBe(true);
    expect(loaded.warnings).toMatchObject([{ code: 'built-later' }]);
    expect(loaded.warnings[0]?.message).toContain('exchange');
    expect(loaded.warnings[0]?.hint).toContain('M5');
  });

  it('loads a Game with a placards view, with a built-later warning', () => {
    const loaded = load(game({ world: { kind: 'hall' }, views: { phone: { kind: 'placards' } } }));
    expect(loaded.accepted).toBe(true);
    expect(loaded.warnings[0]?.message).toContain('placards');
  });
});

describe('the printed table', () => {
  const lines = (exported: unknown): string[] => table(load(exported));

  it('says where the answers came from, core first and the largest group as the rest', () => {
    expect(lines(game({ world: porch, core: { vitality: 'health' } }))[1]).toContain('(vitality from core · the rest from text)');
  });

  it('names each group of a world with rounds', () => {
    const made = game({ world: porch, rounds: quiz, core: { vitality: 'na', eliminate: 'leave' } });
    expect(lines(made)[1]).toContain('(eliminate, vitality from core · enter, resolve from rounds · the rest from text)');
  });

  it('prints a ceiling, and how long the Room is kept', () => {
    const made = game({ rounds: quiz, players: 4, core: { vitality: { ceiling: 3 } }, room: { keep: 'until-resolved' } });
    expect(lines(made)[0]).toContain('players 4 · Room kept until resolved');
    expect(lines(made)[1]).toContain('vitality ceiling 3');
  });

  it('prints a resolve that core wrote as a test, in words', () => {
    const made = game({ rounds: quiz, core: { resolve: { when: { anyone: { metric: 'score', atLeast: 10 } } } } });
    expect(lines(made)[1]).toContain("resolve when anyone's score at least 10 ");
  });

  it('prints a resolve that core wrote as a function as that', () => {
    expect(lines(game({ rounds: quiz, core: { resolve: () => false } }))[1]).toContain('resolve by a function ');
  });

  it('prints every reason of a refused Game, the first on its head line and the rest below with their codes', () => {
    const printed = lines(game({ world: porch, core: { eliminate: 'out-until-next-round' } }));
    expect(printed[0]).toContain('fixture · REFUSED core-unwritten · vitality:');
    expect(printed[1]).toContain('contradiction · eliminate:');
    expect(printed[2]).toContain('not-built · ');
  });

  it('prints the six answers of a refused Game too, with WRITE IT where the Game must say', () => {
    expect(lines(game({ world: porch })).find((line) => line.includes('enter '))).toContain('vitality WRITE IT');
  });
});

describe('load diagnostics', () => {
  it('gives one error for each reason of a refused Game: its Game, code, message and hint', () => {
    const entries = diagnose(load(game({ world: porch })));
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ level: 'error', game: 'fixture', code: 'core-unwritten' });
    expect(entries[0]?.message).toContain('vitality');
    expect(entries[0]?.hint).toContain('core.vitality');
  });

  it('gives one warning for each warning of an accepted Game', () => {
    expect(diagnose(load(game({ world: { kind: 'hall' }, features: ['exchange'] })))).toMatchObject([{ level: 'warning', game: 'fixture', code: 'built-later' }]);
  });

  it('gives nothing for a Game that loads clean', () => {
    expect(diagnose(load(game({ rounds: quiz })))).toEqual([]);
  });

  it('keeps every entry it is given in one list, in order', () => {
    const list = diagnosticList();
    list.add(...diagnose(load(game({ world: porch }))));
    list.add({ level: 'warning', code: 'slow-tick', message: 'a tick took 40ms', hint: '' });
    expect(list.entries().map((entry) => entry.code)).toEqual(['core-unwritten', 'slow-tick']);
  });
});

describe('refusedGameStopsBoot', () => {
  const refused = load(game({ world: porch }));
  const accepted = load(game({ rounds: quiz }));

  it('is off by default: a refused Game does not stop the boot', () => {
    expect(defaults.refusedGameStopsBoot).toBe(false);
    expect(stopsBoot([accepted, refused], defaults)).toBe(false);
  });

  it('stops the boot, when on, if any Game was refused', () => {
    expect(stopsBoot([accepted, refused], { ...defaults, refusedGameStopsBoot: true })).toBe(true);
  });

  it('does not stop the boot, when on, if every Game was accepted', () => {
    expect(stopsBoot([accepted], { ...defaults, refusedGameStopsBoot: true })).toBe(false);
  });
});
