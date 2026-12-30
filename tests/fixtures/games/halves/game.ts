import { budget, fx, game, int } from 'threshold'

// A Game for the metrics' own tests of an amount that is not whole: three and a half points added to the built-in
// score and one and a half set as it, and half a point to a count the Game declares and out of a budget.
export default game({
  world: { kind: 'hall' },
  metrics: {
    tally: int(),
    coins: budget({ start: 3 }),
  },
  actions: {
    three: { do: c => [fx.add(c.who, 'score', 3)] },
    votes: { do: c => [fx.add(c.who, 'score', 3.5)] },
    reset: { do: c => [fx.set(c.who, 'score', 1.5)] },
    chip: { do: c => [fx.add(c.who, 'tally', 0.5)] },
    shave: { do: c => [fx.add(c.who, 'coins', -0.5)] },
  },
})
