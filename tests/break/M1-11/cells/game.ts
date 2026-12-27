import { fx, game } from 'threshold'

// A board of nine cells, kept as bytes: state that can be copied, and so the loader takes it.
export default game({
  world: { kind: 'hall' },
  state: { cells: new Uint8Array(9) },
  actions: {
    poke: { do: c => [fx.add(c.who, 'score', 1)] },
  },
})
