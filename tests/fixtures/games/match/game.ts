import { fx, game } from 'threshold'

// A Room kept until it has resolved: it outlives an empty spell, and ends once it has a result and nobody is in it.
export default game({
  world: { kind: 'hall' },
  room: { keep: 'until-resolved' },
  actions: {
    finish: { do: c => [fx.resolve({ winner: c.who })] },
  },
})
