import { fx, game } from 'threshold'

// A hall that is kept forever, where health matters: it is the traveler's real health, and what happens to it follows them out.
export default game({
  world: { kind: 'hall' },
  core: { vitality: 'health' },
  actions: {
    bruise: { do: c => [fx.hurt(c.who, 30)] },
  },
})
