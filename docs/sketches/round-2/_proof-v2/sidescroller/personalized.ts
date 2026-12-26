import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  look: '8-bit',
  world: {
    avatar: { airJumps: 1 },
    things: { mushroom: { at: [37, 5], confers: { poisoned: 1 } } },
  },
  core: { vitality: { ceiling: 3 } },
  hud: { health: 'hearts' },
  cues: { jump: 'boing' },
  conditions: { poisoned: { pace: '10s', confers: { damage: 1 }, endsOn: 'eliminate' } },
  on: { touch: { mushroom: c => [fx.remove(c.target)] } },   // adds to the conferral: the mushroom is used up
})
