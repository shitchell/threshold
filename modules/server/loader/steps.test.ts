import { fileURLToPath } from 'node:url';
import { budget, flag, fx, game, int } from 'threshold';
import { describe, expect, it } from 'vitest';
import { builtSpines } from '../spines/answers';
import { load } from './catalogue';
import { door } from './door';
import { judge, type Loaded } from './judge';
import { readLibrary } from './library';
import { respawn } from './respawn';
import { defaults } from './settings';
import type { Def } from './shape';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const spines = await builtSpines();
const { library } = readLibrary(`${root}library`);

const hall = { kind: 'hall' } as const;
const quiz = { count: 1, steps: { play: { kind: 'poll', choices: ['a', 'b'], lasts: '30s' } } } as const;

const judged = (exported: unknown): Loaded => judge('fixture', exported, spines, defaults, library);
const codes = (loaded: Loaded): string[] => loaded.reasons.map((reason) => reason.code);
const said = (loaded: Loaded): string => [...loaded.reasons, ...loaded.warnings].map((reason) => `${reason.code} ${reason.message} — ${reason.hint}`).join('\n');
const as = <Name extends string>(name: string) => name as Name;

describe('the loader, step 5: every name is resolved', () => {
  it('refuses a Game that lays an item the library does not hold as unknown-name, and names the nearest id', () => {
    const loaded = judged(game({ world: { ...hall, things: { bowl: { item: as('aple') } } } }));
    expect(loaded).toMatchObject({ accepted: false, code: 'unknown-name' });
    expect(said(loaded)).toContain('aple');
    expect(said(loaded)).toContain('did you mean apple?');
  });

  it('accepts the same Game with the name as the library has it, and counts it as resolved', () => {
    const loaded = judged(game({ world: { ...hall, things: { bowl: { item: 'apple' } } } }));
    expect(loaded.accepted).toBe(true);
    expect(loaded.names).toEqual({ resolved: 1, unresolved: 0 });
  });

  it('refuses a piece the library does not hold, a condition it does not hold, and a metric nothing declares, each with the nearest', () => {
    expect(said(judged(game({ world: { ...hall, things: { slab: { piece: as('crad') } } } })))).toContain('did you mean card?');
    expect(said(judged(game({ world: hall, conditions: { poisned: true } })))).toContain('did you mean poisoned?');
    const costs = judged(game({ metrics: { guesses: budget({ start: 1 }) }, rounds: { count: 1, steps: { play: { kind: 'poll', choices: ['a'], costs: 'gueses' as 'guesses' } } } }));
    expect(costs.code).toBe('unknown-name');
    expect(said(costs)).toContain('did you mean guesses?');
    expect(judged(game({ world: hall, triggers: [{ metric: 'nerv' as never, atMost: 0, raise: 'spook' }] })).code).toBe('unknown-name');
  });

  it('refuses a text world that starts at, or leads to, a place it does not have', () => {
    const places = { porch: { text: 'A porch.', exits: { in: 'hal' } }, hall: { text: 'A hall.' } };
    const loaded = judged(game({ world: { kind: 'text', start: 'porch', places }, core: { vitality: 'na' } }));
    expect(loaded.code).toBe('unknown-name');
    expect(said(loaded)).toContain('did you mean hall?');
    expect(judged(game({ world: { kind: 'text', start: 'porch', places: { porch: { text: 'A porch.' } } }, core: { vitality: 'na' } })).accepted).toBe(true);
  });

  it('refuses an action whose key is a stock command, and one whose key is a step of its rounds', () => {
    const stock = judged(game({ world: hall, actions: { inventory: { do: () => [] } } }));
    expect(stock.code).toBe('unknown-name');
    expect(said(stock)).toContain('inventory');
    expect(judged(game({ rounds: quiz, actions: { play: { do: () => [] } } })).code).toBe('unknown-name');
    expect(judged(game({ rounds: quiz, actions: { cheer: { do: () => [] } } })).accepted).toBe(true);
  });

  it('accepts a Game whose cue names a sound that no folder holds, with a warning that it falls back', () => {
    const loaded = judged(game({ world: hall, cues: { wrong: 'sad-trombone' } }));
    expect(loaded.accepted).toBe(true);
    expect(loaded.warnings.map((warning) => warning.code)).toEqual(['fallback']);
    expect(said(loaded)).toContain('sad-trombone');
    expect(said(loaded)).toContain('falls back');
  });

  it('with strictNames on, refuses that Game as unknown-name, and still takes a sound that a folder holds', () => {
    const strict = { ...defaults, strictNames: true };
    const loaded = judge('fixture', game({ world: hall, cues: { wrong: 'sad-trombone' } }), spines, strict, library);
    expect(loaded).toMatchObject({ accepted: false, code: 'unknown-name', warnings: [] });
    expect(said(loaded)).toContain('sad-trombone');
    expect(judge('fixture', game({ world: hall, cues: { wrong: 'sad-trombone' } }), spines, strict, { ...library, sounds: new Set(['sad-trombone']) }).accepted).toBe(true);
  });

  it('finds a sound that a folder holds, and warns of nothing', () => {
    const loaded = judge('fixture', game({ world: hall, cues: { wrong: 'sad-trombone' } }), spines, defaults, { ...library, sounds: new Set(['sad-trombone']) });
    expect(loaded.warnings).toEqual([]);
  });

  it('warns of a material, of an interpret key that nothing installed confers, and of a refuse key that nothing installed is, and loads', () => {
    const loaded = judged(game({ rounds: { count: 1, steps: { play: { kind: 'poll', choices: ['a'], of: 'glas' } } }, interpret: { vitalty: 'heal' }, refuse: { wepon: 'No.' } }));
    expect(loaded.accepted).toBe(true);
    expect(loaded.warnings).toHaveLength(3);
    expect(said(loaded)).toContain('did you mean glass?');
    expect(said(loaded)).toContain('did you mean vitality?');
    expect(said(loaded)).toContain('did you mean weapon?');
    expect(judged(game({ rounds: quiz, interpret: { vitality: 'heal' }, refuse: { weapon: 'No.' } })).warnings).toEqual([]);
  });

  it('gives a Game that is refused at two steps the code of the earlier one, and lists both reasons', () => {
    const loaded = judged(game({ world: { ...hall, things: { bowl: { item: as('aple') } } }, turns: 'alternate' }));
    expect(loaded.code).toBe('not-built');
    expect(codes(loaded)).toEqual(['not-built', 'unknown-name']);
  });
});

describe('the loader, step 6: each use of a metric against its kind', () => {
  const round = (step: object, metrics: object) => game({ metrics, rounds: { count: 1, steps: { play: { kind: 'poll', choices: ['a'], ...step } } } } as never);

  it('refuses costs that names a flag as metric-misuse, and takes costs that names a number', () => {
    const loaded = judged(round({ costs: 'ready' }, { ready: flag() }));
    expect(loaded).toMatchObject({ accepted: false, code: 'metric-misuse' });
    expect(said(loaded)).toContain('ready');
    expect(judged(round({ costs: 'guesses' }, { guesses: budget({ start: 1, renew: 'round' }) })).accepted).toBe(true);
  });

  it('refuses a test that uses is on a number, and one that uses atMost on a flag', () => {
    expect(judged(game({ world: hall, metrics: { nerve: int() }, triggers: [{ metric: 'nerve', is: true, raise: 'spook' }] } as never)).code).toBe('metric-misuse');
    expect(judged(game({ world: hall, metrics: { ready: flag() }, triggers: [{ metric: 'ready', atMost: 0, raise: 'spook' }] } as never)).code).toBe('metric-misuse');
    expect(judged(game({ world: hall, metrics: { ready: flag(), nerve: int() }, triggers: [{ metric: 'ready', is: true, raise: 'go' }, { metric: 'nerve', atLeast: 1, raise: 'go' }, { metric: 'health', atMost: 0, raise: 'go' }] })).accepted).toBe(true);
  });

  it("refuses renew: 'round' in a Game that has no rounds", () => {
    const loaded = judged(game({ world: hall, metrics: { guesses: budget({ start: 1, renew: 'round' }) } }));
    expect(loaded.code).toBe('metric-misuse');
    expect(said(loaded)).toContain('rounds');
  });

  it('gives a Game with an unknown name and a misused metric the code unknown-name, and lists both', () => {
    const loaded = judged(game({ world: { ...hall, things: { bowl: { item: as('aple') } } }, metrics: { guesses: budget({ renew: 'round' }) } }));
    expect(codes(loaded)).toEqual(['unknown-name', 'metric-misuse']);
  });
});

describe('the loader, step 3: a respawn that leaves real health at zero', () => {
  const pit = (more: object): Def => (game({ world: hall, core: { vitality: { mode: 'real' }, eliminate: 'respawn' }, ...more } as never) as unknown as { def: Def }).def;

  it('is refused as a contradiction where the dry run of on.eliminate leaves one who is at zero there', () => {
    expect(respawn(pit({}), 'real')).toMatchObject({ code: 'contradiction' });
    expect(respawn(pit({ on: { eliminate: () => [fx.say('{who} falls.')] } }), 'real')).toMatchObject({ code: 'contradiction' });
    expect(respawn(pit({ on: { eliminate: (c: { who: never }) => [fx.heal(c.who, 0)] } }), 'real')?.code).toBe('contradiction');
  });

  it('is not refused where on.eliminate heals them, or sets their health above zero', () => {
    expect(respawn(pit({ on: { eliminate: (c: { who: never }) => [fx.heal(c.who, 'full')] } }), 'real')).toBeUndefined();
    expect(respawn(pit({ on: { eliminate: (c: { who: never }) => [fx.set(c.who, 'health' as never, 1 as never)] } }), 'real')).toBeUndefined();
    expect(respawn(pit({ on: { eliminate: (c: { who: never }) => [fx.add(c.who, 'health' as never, 2)] } }), 'real')).toBeUndefined();
  });

  it('is not refused where health is borrowed: a respawn refills it', () => {
    expect(respawn(pit({}), 'borrowed')).toBeUndefined();
  });

  it('is not dry-run by the loader while respawn is not built: the Game is refused as not-built, with no contradiction among its reasons', () => {
    const loaded = judged(game({ world: hall, core: { vitality: { mode: 'real' }, eliminate: 'respawn' } }));
    expect(loaded.code).toBe('not-built');
    expect(codes(loaded)).not.toContain('contradiction');
  });
});

describe('the loader, step 7: the static door card', () => {
  it('words a rule by its dry run, in the step it holds in, and a blow by the material of what it meets', async () => {
    const trivia = await load(`${root}games/trivia`, defaults, library);
    const card = door(trivia, library, ['apple', 'pistol']);
    expect(card.health).toBeUndefined();
    expect(card.carried.map(({ item, verb }) => `${item} ${verb}`)).toEqual(['apple consume', 'pistol shoot']);
    expect(card.carried[0]?.meanings).toEqual([{ confers: 'vitality', amount: 20, kind: 'example', effects: [{ effect: 'add', metric: 'guesses', by: 1 }], during: 'guess', once: 'round' }]);
    expect(card.carried[1]).toMatchObject({ aim: ['card'], meanings: [{ confers: 'damage', kind: 'blow', materials: [{ of: 'card', name: 'glass', breaks: true }] }] });
  });

  it('gives amounts in the units of the Game, says whose health it is, and gives the Game\'s words where it refuses a use', async () => {
    const hearts = await load(`${root}games/trivia-hearts`, defaults, library);
    const card = door(hearts, library, ['apple', 'pistol']);
    expect(card.health).toEqual({ ceiling: 3, mode: 'borrowed' });
    expect(card.carried[0]?.meanings.find((each) => each.kind === 'stock')).toMatchObject({ word: 'heal', amount: 0.6 });
    expect(card.carried[1]?.refused).toContain('Put that away');
  });

  it('counts the items a Game lays, and lists the conditions it honours with what a tick confers', () => {
    const laid = judged(game({ world: { ...hall, things: { a: { item: 'apple' }, b: { item: 'apple' }, c: { item: 'pistol' } } }, core: { vitality: { ceiling: 10 } }, conditions: { poisoned: true } }));
    const card = door(laid, library, []);
    expect(card.placed).toEqual([{ item: 'apple', count: 2 }, { item: 'pistol', count: 1 }]);
    expect(card.conditions).toEqual([{ name: 'poisoned', pace: 'action', confers: { damage: 0.5 } }]);
    expect(door(judged(game({ world: hall, conditions: { poisoned: false } })), library, []).conditions).toEqual([]);
  });

  it('says of a rule that throws in its dry run only that it is a rule', () => {
    const loaded = judged(game({ world: hall, interpret: { vitality: () => { throw new Error('no'); } } }));
    expect(door(loaded, library, ['apple']).carried[0]?.meanings).toEqual([{ confers: 'vitality', amount: 20, kind: 'rule' }]);
  });

  it('lets a blow meet each item a Game lays, by the material of its definition, as the Room does', () => {
    const shot = (things: Record<string, { item: 'lantern' | 'apple' }>) => door(judged(game({ world: { ...hall, things } })), library, ['pistol']).carried[0];
    expect(shot({ lamp: { item: 'lantern' } })).toMatchObject({ aim: ['thing'], meanings: [{ confers: 'damage', amount: 30, kind: 'blow', materials: [{ of: 'thing', name: 'glass', breaks: true }] }] });
    expect(shot({ lamp: { item: 'lantern' }, fruit: { item: 'apple' }, more: { item: 'apple' } })?.meanings[0]?.materials).toEqual([{ of: 'thing', name: 'glass', breaks: true }, { of: 'thing', name: 'default', breaks: false }]);
    expect(shot({})).toMatchObject({ aim: ['target'], meanings: [{ confers: 'damage', kind: 'nothing' }] });
  });

  it('says of a rule that answers with a promise only that it is a rule, and leaves what the promise comes to to nobody', async () => {
    const unhandled: unknown[] = [];
    const heard = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', heard);
    const flooded = async () => { throw new Error('the cellar is flooded'); };
    const within = () => [{ effect: 'add', metric: 'score', by: 1 }, Promise.reject(new Error('the attic too'))];
    const meanings = (rule: unknown) => door(judged(game({ world: hall, interpret: { vitality: rule as never } })), library, ['apple']).carried[0]?.meanings;
    expect(meanings(flooded)).toEqual([{ confers: 'vitality', amount: 20, kind: 'rule' }]);
    expect(meanings(within)).toEqual([{ confers: 'vitality', amount: 20, kind: 'rule' }]);
    await new Promise((settled) => setTimeout(settled, 20));
    process.off('unhandledRejection', heard);
    expect(unhandled).toEqual([]);
  });
});
