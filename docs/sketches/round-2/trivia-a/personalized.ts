import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  core: { vitality: { ceiling: 3 }, eliminate: 'spectate' },
  hud: { health: 'hearts' },
  rounds: { steps: { guess: { on: { wrong: c => [fx.hurt(c.who, 1)] } } } },

  pieces: { card: { corners: 'round', font: 'marker' } },
  materials: { glass: { look: 'stained-glass', tint: 'rose' } },
  cues: { wrong: 'sad-trombone' },
  refuse: { weapon: 'Put that away. This is family quiz night, and the glass is rented.' },
})
