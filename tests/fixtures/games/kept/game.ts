import { fx, game, int } from 'threshold'

// A hall that is kept forever: what its Room holds for a traveler is there when they come back.
export default game({
  world: { kind: 'hall' },
  metrics: { tally: int() },
  actions: {
    count: { do: c => [fx.add(c.who, 'tally', 1)] },
  },
  on: {
    exit: () => [fx.say('{who} waves goodbye.')],
  },
})
