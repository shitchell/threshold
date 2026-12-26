import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  look: '8-bit',
  world: {
    avatar: { airJumps: 1 },
    things: { mushroom: { at: [37, 5], text: 'A purple-spotted mushroom. It does not look friendly.' } },
  },
  core: { vitality: { ceiling: 3 } },
  hud: { health: 'hearts' },
  cues: { jump: 'boing' },
  conditions: { poisoned: { pace: '10s', endsOn: 'eliminate' } },
  on: { touch: { mushroom: c => [fx.afflict(c.who, 'poisoned'), fx.remove(c.target)] } },
})
