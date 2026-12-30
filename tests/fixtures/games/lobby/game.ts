import { fx, game } from 'threshold'

// A Game that waits in a lobby for two of up to eight, keeps a score, and ends when somebody says so.
export default game({
  players: [2, 8],
  world: { kind: 'hall' },
  room: { keep: 'until-empty' },
  core: { enter: 'lobby' },
  state: { begun: 0 },
  actions: {
    point: { do: c => [fx.add(c.who, 'score', 1)] },
    finish: { do: c => [fx.resolve({ winner: c.who, because: 'Somebody said so.' })] },
  },
  on: {
    start: c => [fx.patch({ begun: c.state.begun + 1 }), fx.say('Play begins.')],
  },
})
