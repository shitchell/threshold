import { game, fx } from 'threshold'

export default game({
  world: { kind: 'hall' },
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
  },
})
