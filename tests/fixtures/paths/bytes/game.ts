import { fx, game } from 'threshold'

// A Game that keeps bytes in its state, for the dispatcher's own tests: a rule that writes into them, and one that reads them.
export default game({
  world: { kind: 'hall' },
  state: { cells: new Uint8Array(2) },
  actions: {
    smudge: {
      do: c => {
        c.state.cells[0] = 9
        return [fx.say(`smudged to ${c.state.cells[0]}`)]
      },
    },
    read: { do: c => [fx.say(`cell ${c.state.cells[0]}`)] },
  },
})
