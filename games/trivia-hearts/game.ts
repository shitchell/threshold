import { extend, fx } from 'threshold'
import base from '../trivia/game'

export default extend(base, {
  core: { vitality: { ceiling: 3 } },                // rounds + vitality: eliminate is 'spectate' by itself
  on: { wrong: c => [fx.hurt(c.who, 1)] },
  hud: { health: 'hearts' },
  pieces: { card: { corners: 'round', font: 'marker' } },
  cues: { wrong: 'sad-trombone' },
  refuse: { weapon: 'Put that away. This is family quiz night, and the glass is rented.' },
})
