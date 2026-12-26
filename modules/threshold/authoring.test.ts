import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import * as threshold from 'threshold';
import { board, budget, deck, extend, flag, fx, game, int } from 'threshold';
import type { Ctx, Effect, Fx, Metric, Rule, Thing } from 'threshold';

type Own = { guesses: Metric<number> };

/** Two travelers as a rule meets them in a two-seat Room: each is the other's opponent, so neither is a tree. */
function pair(): [Thing<Own>, Thing<Own>] {
  const seat = (id: string) => ({
    id,
    kind: 'traveler',
    name: id,
    health: 100,
    height: 0,
    score: 0,
    guesses: 1,
    contents: [] as Thing<Own>[],
    is: () => false,
    opponent: undefined as unknown as Thing<Own>,
  });
  const ada = seat('ada');
  const bo = seat('bo');
  ada.opponent = bo;
  bo.opponent = ada;
  return [ada, bo];
}

/** True when the value comes back from JSON as it went in: no cycle, no function, no key lost. */
function survives(value: unknown): boolean {
  try {
    return isDeepStrictEqual(JSON.parse(JSON.stringify(value)), value);
  } catch {
    return false;
  }
}

/** A Game in the shape of trivia, made new on every call. */
function quiz() {
  return game({
    players: [2, 8],
    metrics: { guesses: budget({ start: 1, renew: 'round' }) },
    rounds: {
      each: ['moons', 'legs', 'oceans'],
      steps: {
        guess: { kind: 'poll', costs: 'guesses', lasts: '20s' },
        reveal: { kind: 'reveal' },
      },
    },
    on: { right: (c) => [fx.add(c.who, 'score', 1)] },
    cues: { wrong: 'buzz' },
  });
}

/** What the rule at one key of `on` returns for an action by `who`. */
function answer(at: Rule<{}, Own> | Record<string, Rule<{}, Own>> | undefined, who: Thing<Own>): unknown {
  if (typeof at !== 'function') throw new Error(`a rule was expected here, and this is ${JSON.stringify(at)}`);
  return at({ who } as Ctx<{}, Own>);
}

describe('the package', () => {
  it('exports the values the contract declares, and no other', () => {
    const contract = readFileSync(new URL('./index.d.ts', import.meta.url), 'utf8');
    const declared = [...contract.matchAll(/^export (?:function|const) (\w+)/gm)].map((match) => match[1]);
    expect(Object.keys(threshold).sort()).toEqual(['board', 'budget', 'deck', 'extend', 'flag', 'fx', 'game', 'int']);
    expect(Object.keys(threshold).sort()).toEqual(declared.sort());
  });
});

describe('game', () => {
  it('holds the definition it was given, as def', () => {
    const def = { players: 2, cues: { wrong: 'buzz' } };
    expect(game(def)).toStrictEqual({ def: { players: 2, cues: { wrong: 'buzz' } } });
  });
});

describe('extend', () => {
  it('merges an object by key and replaces an array', () => {
    const variant = extend(quiz(), {
      rounds: { each: ['bees'], steps: { guess: { lasts: '45s' } } },
      cues: { right: 'ding' },
      core: { vitality: { ceiling: 3 } },
    });
    expect(variant.def.rounds?.steps).toEqual({ guess: { kind: 'poll', costs: 'guesses', lasts: '45s' }, reveal: { kind: 'reveal' } });
    expect(variant.def.cues).toEqual({ wrong: 'buzz', right: 'ding' });
    expect(variant.def.core).toEqual({ vitality: { ceiling: 3 } });
    expect(variant.def.rounds?.each).toEqual(['bees']);
    expect(variant.def.players).toEqual([2, 8]);
  });

  it('keeps the keys of the base in their order, and adds new keys after them', () => {
    const variant = extend(quiz(), { rounds: { steps: { recap: { kind: 'reveal' }, reveal: { lasts: '5s' }, guess: { lasts: '45s' } } } });
    expect(Object.keys(variant.def.rounds?.steps ?? {})).toEqual(['guess', 'reveal', 'recap']);
  });

  it('replaces a scalar, and a rule that is not under also', () => {
    const [ada] = pair();
    const variant = extend(quiz(), { players: 4, on: { right: (c) => [fx.hurt(c.who, 1)] } });
    expect(variant.def.players).toBe(4);
    expect(answer(variant.def.on?.right, ada)).toEqual([{ effect: 'hurt', target: 'ada', by: 1 }]);
  });

  it('under also keeps the rule of the base and runs the rule of the patch after it', () => {
    const [ada] = pair();
    const variant = extend(quiz(), { on: { right: { also: (c) => [fx.hurt(c.who, 1)] } } });
    expect(answer(variant.def.on?.right, ada)).toEqual([
      { effect: 'add', to: 'ada', metric: 'score', by: 1 },
      { effect: 'hurt', target: 'ada', by: 1 },
    ]);
  });

  it('keeps also as it was written where the base has no rule for it to follow', () => {
    const heal: Rule<{}, Own> = (c) => [fx.heal(c.who, 1)];
    const variant = extend(quiz(), { interpret: { vitality: { also: heal } } });
    expect(variant.def.interpret).toEqual({ vitality: { also: heal } });
  });

  it('drops a key that the patch sets to undefined', () => {
    const variant = extend(quiz(), { rounds: { steps: { reveal: undefined } }, cues: undefined });
    expect(Object.keys(variant.def.rounds?.steps ?? {})).toEqual(['guess']);
    expect(Object.keys(variant.def)).toEqual(['players', 'metrics', 'rounds', 'on']);
  });

  it('leaves the base as it was', () => {
    const base = quiz();
    extend(base, {
      players: 4,
      metrics: { guesses: { opts: { start: 3 } } },
      rounds: { each: ['bees'], steps: { guess: { lasts: '45s' }, reveal: undefined } },
      cues: { right: 'ding' },
      core: { vitality: 'health' },
    });
    expect(JSON.stringify(base.def)).toBe(JSON.stringify(quiz().def));
  });

  it('gives the variant lists and objects of its own, so that changing one Game changes no other', () => {
    const base = quiz();
    const variant = extend(base, { cues: { right: 'ding' } });
    expect(variant.def.rounds?.each).toEqual(['moons', 'legs', 'oceans']);
    expect(variant.def.rounds?.each).not.toBe(base.def.rounds?.each);
    expect(variant.def.rounds?.steps?.guess).not.toBe(base.def.rounds?.steps?.guess);
  });
});

describe('the metric makers', () => {
  it('return the kind and the options that were written', () => {
    expect(int({ start: 2, scope: 'realm' })).toStrictEqual({ kind: 'count', opts: { start: 2, scope: 'realm' } });
    expect(budget({ start: 1, renew: 'round' })).toStrictEqual({ kind: 'budget', opts: { start: 1, renew: 'round' } });
    expect(flag()).toStrictEqual({ kind: 'flag', opts: {} });
  });
});

describe('board and deck', () => {
  it('return the name of the piece and what was asked of it', () => {
    expect(board(19, 19, { stones: ['black', 'white'] })).toStrictEqual({ piece: 'board', columns: 19, rows: 19, stones: ['black', 'white'] });
    expect(board(3, 3)).toStrictEqual({ piece: 'board', columns: 3, rows: 3 });
    expect(deck({ hand: 7 })).toStrictEqual({ piece: 'deck', hand: 7 });
    expect(deck()).toStrictEqual({ piece: 'deck' });
  });
});

describe('what the makers return', () => {
  it('survives JSON.stringify: a metric, a board, a deck, and a Game that has no rule', () => {
    const made = {
      int: int({ range: [0, 9] }),
      budget: budget({ start: 1 }),
      flag: flag({ visible: 'owner' }),
      board: board(19, 19, { stones: ['black', 'white'] }),
      deck: deck({ hand: 7 }),
      game: game({ players: 2, metrics: { ready: flag() } }),
      variant: extend(game({ players: 2, cues: { wrong: 'buzz' } }), { cues: { right: 'ding' } }),
    };
    expect(Object.entries(made).filter(([, value]) => !survives(value)).map(([name]) => name)).toEqual([]);
  });
});

describe('fx', () => {
  /** One call of every constructor the contract declares: a name missing here, or one too many, does not compile. */
  function calls(): Record<keyof Fx, Effect> {
    const [ada, bo] = pair();
    const apple = { ...ada, id: 'apple-1', kind: 'apple', name: 'apple' };
    return {
      add: fx.add(ada, 'guesses', -1),
      set: fx.set(ada, 'score', 0),
      hurt: fx.hurt(bo, 1),
      heal: fx.heal(ada, 'full'),
      afflict: fx.afflict(bo, 'poisoned'),
      eliminate: fx.eliminate(bo),
      take: fx.take(ada, apple),
      give: fx.give(bo, apple),
      move: fx.move(apple, ada, bo),
      drop: fx.drop(ada, apple),
      use: fx.use(ada, apple, 'consume'),
      place: fx.place(apple, 'cellar'),
      remove: fx.remove(apple),
      strike: fx.strike(bo, 20),
      mark: fx.mark(bo, 'splat', 'team'),
      patch: fx.patch<{ open: boolean; seen: string[] }>({ open: true, seen: ['hall'] }),
      resolve: fx.resolve({ winner: ada, winners: [ada], ranks: [ada, [bo]], because: 'The door swings open.', at: [ada, bo] }),
      raise: fx.raise('alarm', { who: ada, target: bo, amount: 2 }),
      say: fx.say('{who} waves.', bo),
      ask: fx.ask(ada, { say: ['Open the door?'], yes: [fx.say('It opens.')] }),
      cue: fx.cue('ding', bo),
      refuse: fx.refuse('Not now.'),
      must: fx.must(fx.take(ada, apple)),
      attempt: fx.attempt(fx.hurt(bo, 1), fx.say('Ow.')),
      once: fx.once(fx.afflict(ada, 'poisoned')),
      onceEach: fx.onceEach(ada, fx.say('Welcome.', ada)),
    };
  }

  it('has the 26 constructors of the contract, and no other', () => {
    expect(Object.keys(fx).sort()).toEqual(Object.keys(calls()).sort());
    expect(Object.keys(fx)).toHaveLength(26);
  });

  it('each of the 26 names returns data that says which effect it is', () => {
    const made = calls();
    expect(Object.values(made).map((effect) => effect.effect)).toEqual(Object.keys(made));
  });

  it('each of the 26 names returns data that survives JSON.stringify', () => {
    const made = calls();
    expect(Object.keys(made)).toHaveLength(26);
    expect(Object.entries(made).filter(([, effect]) => !survives(effect)).map(([name]) => name)).toEqual([]);
  });

  it('holds a thing by its id, whether it was given the thing or its id', () => {
    const [ada, bo] = pair();
    expect(fx.move(ada, bo, ada)).toStrictEqual({ effect: 'move', item: 'ada', from: 'bo', to: 'ada' });
    expect(fx.place(ada, 'cellar')).toStrictEqual({ effect: 'place', thing: 'ada', at: 'cellar' });
    expect(fx.place('key', bo)).toStrictEqual({ effect: 'place', thing: 'key', at: 'bo' });
    expect(fx.resolve({ winner: ada, winners: 'everyone', ranks: [ada, [bo]] })).toStrictEqual({
      effect: 'resolve',
      outcome: { winner: 'ada', winners: 'everyone', ranks: ['ada', ['bo']] },
    });
    expect(fx.raise('alarm', { target: bo })).toStrictEqual({ effect: 'raise', action: 'alarm', about: { target: 'bo' } });
  });

  it('leaves out what was not given', () => {
    const [ada] = pair();
    expect(fx.drop(ada)).toStrictEqual({ effect: 'drop', who: 'ada' });
    expect(fx.refuse()).toStrictEqual({ effect: 'refuse' });
    expect(fx.raise('alarm')).toStrictEqual({ effect: 'raise', action: 'alarm' });
  });

  it('a modifier holds its effects in the order they were given', () => {
    const [ada, bo] = pair();
    expect(fx.attempt(fx.hurt(bo, 1), fx.say('Ow.'))).toStrictEqual({
      effect: 'attempt',
      effects: [
        { effect: 'hurt', target: 'bo', by: 1 },
        { effect: 'say', text: 'Ow.' },
      ],
    });
    expect(fx.onceEach(ada, fx.say('Welcome.', ada))).toStrictEqual({
      effect: 'onceEach',
      who: 'ada',
      effects: [{ effect: 'say', text: 'Welcome.', to: 'ada' }],
    });
  });
});

describe('the seven Games', () => {
  it('trivia-hearts keeps the two steps of trivia and takes a ceiling of 3', async () => {
    const { default: hearts } = await import('../../games/trivia-hearts/game');
    expect(Object.keys(hearts.def.rounds?.steps ?? {}).join()).toBe('guess,reveal');
    expect(JSON.stringify(hearts.def.core?.vitality)).toBe('{"ceiling":3}');
  });

  it('each can be imported, and its default export holds a definition', async () => {
    const ids = ['hub', 'trivia', 'trivia-hearts', 'party-prompt', 'party-prompt-family', 'text-adventure', 'text-adventure-barrow'];
    const held = await Promise.all(ids.map(async (id) => typeof (await import(`../../games/${id}/game.ts`)).default?.def));
    expect(held).toEqual(ids.map(() => 'object'));
  });
});
