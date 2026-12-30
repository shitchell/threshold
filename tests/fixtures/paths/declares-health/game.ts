import { game, int } from 'threshold'

// A Game that declares a metric called health, past the compiler: health is built in, and a Game uses it and declares
// none, so this one does not load.
const metrics = { health: int() } as {}

export default game({
  world: { kind: 'hall' },
  metrics,
})
