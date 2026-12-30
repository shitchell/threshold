import { fx, game } from 'threshold'

// A lobby for two whose `start` raises `start` again: the unit that begins play runs away.
export default game({
  players: 2,
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { enter: 'lobby' },
  on: {
    start: () => [fx.raise('start')],
  },
})
