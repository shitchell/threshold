import { fx, game } from 'threshold'

// A lobby for two to eight whose `start` raises `start` again: the unit of the command that begins play runs away.
export default game({
  players: [2, 8],
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { enter: 'lobby' },
  on: {
    start: () => [fx.raise('start')],
  },
})
