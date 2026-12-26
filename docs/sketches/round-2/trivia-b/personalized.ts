import { extend, fx } from 'threshold'
import plain from './plain'

export default extend(plain, {
  core: { vitality: { ceiling: 3 }, eliminate: 'spectate' },
  on: { wrong: c => [fx.hurt(c.who, 1)] },
  hud: { health: 'hearts' },
  pieces: { card: { corners: 'round', font: 'marker' } },
  cues: { wrong: 'sad-trombone' },
  refuse: { weapon: 'The quizmaster tuts: "Holster it. The only things we fire in this house are questions."' },
})
