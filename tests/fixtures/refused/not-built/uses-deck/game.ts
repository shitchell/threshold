import { game, deck } from 'threshold'

export default game({
  players: [2, 4],
  state: { cards: deck({ hand: 5 }) },
  rounds: { count: 1, steps: { play: { lasts: '30s' } } },
})
