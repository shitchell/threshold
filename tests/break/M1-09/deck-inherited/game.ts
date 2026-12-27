import { deck, extend, game } from 'threshold'

// A variant that never names deck(): it has one because its base does.
const cards = game({
  rounds: { each: ['one'], steps: { guess: { kind: 'poll' } } },
  state: { pile: deck() },
})

export default extend(cards, { name: 'The same again' })
