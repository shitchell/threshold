import { fx, game } from 'threshold'

// A lobby for two or three: the third arrival starts it, and a fourth watches.
export default game({
  players: [2, 3],
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { enter: 'lobby' },
  on: {
    start: () => [fx.say('Play begins.')],
  },
})
