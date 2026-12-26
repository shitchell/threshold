import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  look: 'night',
  world: { course: { laps: 5 } },
  cues: { engine: 'two-stroke' },
  interpret: {
    // The kart running last gets a second, stronger and longer boost on top of the pad's own.
    boost: { also: c => [c.target.place === c.world.travelers.length && fx.boost(c.target, c.amount * 1.5, '3s')] },
  },
})
