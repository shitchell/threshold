import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  look: '8-bit',
  core: { vitality: { ceiling: 3 } },
  hud: { health: 'hearts' },
  cues: { jump: 'boing' },
  conditions: { poisoned: { endsOn: 'eliminate' } },
  world: {
    avatar: { airJumps: 1 },
    things: { mushroom: { at: [33, 4] } },
  },
  on: { touch: { mushroom: c => [fx.afflict(c.who, 'poisoned'), fx.remove(c.target)] } },
})
