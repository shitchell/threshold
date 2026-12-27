import { game } from 'threshold'

// A folder named like an installed Game, holding another Game: a text world that leaves vitality unwritten.
export default game({
  world: {
    kind: 'text',
    start: 'porch',
    places: { porch: { text: 'A porch. This is not the quiz.' } },
  },
})
