// @ts-nocheck
// The compiler is told not to look, so only the loader stands between this word and a Room.
import { game } from 'threshold'

export default game({
  world: { kind: 'text', start: 'porch', places: { porch: { text: 'A porch.' } } },
  core: { vitality: 'helth' },
})
