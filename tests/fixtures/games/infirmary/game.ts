import { fx, game } from 'threshold'

// A lobby, of several Rooms at once, where health is the traveler's own and one whose health is gone keeps their seat and watches. It ends when somebody says so, and can be played again.
export default game({
  players: [2, 8],
  world: { kind: 'hall' },
  room: { keep: 'until-empty', many: true },
  core: { enter: 'lobby', vitality: { mode: 'real' }, eliminate: 'spectate' },
  actions: {
    bruise: { do: c => [fx.hurt(c.who, 30)] },
    finish: { do: c => [fx.resolve({ winner: c.who })] },
  },
  on: {
    eliminate: () => [fx.say('{who} is carried to a bed.')],
  },
})
