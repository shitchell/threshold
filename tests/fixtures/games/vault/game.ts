import { budget, fx, game, int } from 'threshold'

// A Game for the metrics' own tests: a value of each scope, a budget only its owner sees, real health on a scale of three
// hearts, the built-in height, and two writes to what is not this Game's.
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { vitality: { ceiling: 3, mode: 'real' } },
  metrics: {
    tally: int(),
    gold: int({ scope: 'game' }),
    renown: int({ scope: 'shared' }),
    luck: int({ scope: 'shared' }),
    coins: budget({ start: 3, visible: 'owner' }),
  },
  actions: {
    count: { do: c => [fx.add(c.who, 'tally', 1)] },
    earn: { do: c => [fx.add(c.who, 'gold', 1)] },
    praise: { do: c => [fx.add(c.who, 'renown', 2), fx.add(c.who, 'luck', 5)] },
    spend: { do: c => [fx.add(c.who, 'coins', -1), fx.say('{who} pays.')] },
    measure: { do: c => [fx.set(c.who, 'height', 1.8)] },
    bruise: { do: c => [fx.add(c.who, 'health', -1)] },
    fumble: { do: c => [fx.add(c.who, 'gold', 1), fx.add(c.who, 'coins', -9)] },
    typo: { do: c => [fx.add(c.who, 'tally', 1), fx.add(c.who, 'glod' as 'score', 1)] },
    poach: { do: c => [fx.add(c.who, 'tally', 1), fx.add(c.who, 'annex:keys' as 'score', 1)] },
  },
})
