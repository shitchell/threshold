import { extend, game } from 'threshold'

// A text Game that writes vitality, and a variant of it that takes the answer back.
const written = game({
  world: { kind: 'text', start: 'porch', places: { porch: { text: 'A porch.' } } },
  core: { vitality: 'health' },
})

export default extend(written, { core: { vitality: undefined } })
