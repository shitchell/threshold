import { game } from 'threshold'

export default game({
  world: {
    kind: 'text',
    start: 'porch',
    places: { porch: { text: 'A porch. Nothing happens here.' } },
  },
})
